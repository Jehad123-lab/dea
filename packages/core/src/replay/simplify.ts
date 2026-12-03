// A stand-in for a site's mesh that keeps its surface closed (Round 83).
//
// The vertex-clustering stand-in (rebuild.ts `proxyMesh`) moves every vertex of a cell to one corner and drops the triangles
// that collapse, so the mesh is no longer one surface: wherever the site's shape is thinner than a cell — the rim of a cap,
// the edge of a plate, the side of a cross — the triangles between the two sides fall into one cell and vanish, and the
// picture shows a hairline hole with the colour behind it. On lusion.co's 4,940-vertex cross that is the dark seams and the
// notched caps at t = 0, before anything moves.
//
// This file simplifies the mesh instead of re-gridding it: edges are collapsed cheapest-first under the quadric error metric
// of Garland and Heckbert (Surface Simplification Using Quadric Error Metrics, SIGGRAPH '97), which never removes a vertex
// without welding the surface around it, so the result stays closed — no holes, no cracks, nothing drawn twice. The cost of
// an edge is the squared distance from its contraction point to the planes of the faces that met at its two ends, so flat
// regions lose vertices first and a cap rim or a crease keeps its own.
//
// What is kept: an edge whose two ends carry normals turned away from each other (a hard edge: a box's corner, a cap's rim)
// is not collapsed, and no edge is ever welded across a seam, because a seam is two vertices in the recording and edges only
// exist inside actual triangles. Every other vertex input (UVs, colours, ids) is averaged over the vertices it replaces, the
// same way the clustering stand-in averages a cell.
//
// Nothing here is guessed from a recording: the geometry is the site's own decoded positions and triangles, and the only
// input DEA adds is how many vertices the stand-in may keep.

export interface SimplifyExtra {
  name: string;
  size: number;
  /** the site's values for one vertex */
  read: (v: number) => number[];
  /** an id (batch id, object id): a lookup key, not a quantity to average — the surviving vertex keeps one */
  pick?: boolean;
}

export interface SimplifyInput {
  /** triangle vertex ids, three per triangle */
  tris: ArrayLike<number>;
  /** the recorded position of one vertex */
  posOf: (v: number) => number[];
  /** the site's other per-vertex inputs, to average over the vertices that merge */
  extra?: SimplifyExtra[];
  /** how many vertices the stand-in may keep */
  target: number;
  /** an edge whose ends' unit normals are turned further apart than this (dot below) is a hard edge and is not collapsed */
  hardEdgeDot?: number;
}

export interface SimplifyResult {
  pos: number[];
  idx: number[];
  attrs?: Record<string, { size: number; data: number[] }>;
  /** how many vertices the site's mesh had, of those used by its triangles */
  from: number;
  to: number;
  /** edges collapsed, and edges refused by the hard-edge or shape checks */
  collapsed: number;
  refused: number;
}

const dot3 = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** A binary heap of edges by cost, with lazy deletion: an entry whose vertices changed since it was pushed is skipped. */
class EdgeHeap {
  private cost: number[] = [];
  private a: number[] = [];
  private b: number[] = [];
  private stamp: number[] = [];
  /** a hash of the two ends' versions: an entry whose vertices changed since it was pushed is skipped when it comes up */
  private stampOf: (v: number) => number;
  constructor(stampOf: (v: number) => number) {
    this.stampOf = stampOf;
  }
  get size(): number {
    return this.cost.length;
  }
  push(a: number, b: number, cost: number): void {
    const i = this.cost.length;
    this.cost.push(cost);
    this.a.push(a);
    this.b.push(b);
    this.stamp.push((this.stampOf(a) + this.stampOf(b)) % 4294967291);
    this.up(i);
  }
  pop(): { a: number; b: number; cost: number } | null {
    if (!this.cost.length) return null;
    const top = { a: this.a[0], b: this.b[0], cost: this.cost[0] };
    const last = this.cost.length - 1;
    this.swap(0, last);
    this.cost.pop();
    this.a.pop();
    this.b.pop();
    this.stamp.pop();
    if (this.cost.length) this.down(0);
    return top;
  }
  private swap(i: number, j: number): void {
    [this.cost[i], this.cost[j]] = [this.cost[j], this.cost[i]];
    [this.a[i], this.a[j]] = [this.a[j], this.a[i]];
    [this.b[i], this.b[j]] = [this.b[j], this.b[i]];
    [this.stamp[i], this.stamp[j]] = [this.stamp[j], this.stamp[i]];
  }
  private up(i: number): void {
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.cost[p] <= this.cost[i]) break;
      this.swap(p, i);
      i = p;
    }
  }
  private down(i: number): void {
    for (;;) {
      const l = i * 2 + 1;
      const r = l + 1;
      let m = i;
      if (l < this.cost.length && this.cost[l] < this.cost[m]) m = l;
      if (r < this.cost.length && this.cost[r] < this.cost[m]) m = r;
      if (m === i) break;
      this.swap(i, m);
      i = m;
    }
  }
}

/**
 * Simplify a mesh to at most `target` vertices by collapsing edges, cheapest quadric error first. The surface stays closed:
 * every triangle either survives with one of its corners on the surviving vertex, or is dropped only because it had fewer
 * than three distinct corners left (a degenerate sliver inside a region that is flat there). Returns null when the mesh is
 * too small to simplify.
 */
export function simplifyMesh(input: SimplifyInput): SimplifyResult | null {
  const { tris, posOf, extra = [], target } = input;
  const hardDot = input.hardEdgeDot ?? 0.5;
  const triCount = Math.floor(tris.length / 3);
  if (triCount < 8) return null;

  // compact the ids the triangles use
  const remap = new Map<number, number>();
  const src: number[] = [];
  const at = (v: number): number => {
    let i = remap.get(v);
    if (i == null) {
      i = src.length;
      remap.set(v, i);
      src.push(v);
    }
    return i;
  };
  const T = new Int32Array(triCount * 3);
  for (let t = 0; t < triCount; t++) {
    const a = at(tris[t * 3]);
    const b = at(tris[t * 3 + 1]);
    const c = at(tris[t * 3 + 2]);
    T[t * 3] = a;
    T[t * 3 + 1] = b;
    T[t * 3 + 2] = c;
  }
  const n = src.length;
  if (n <= target) return null;

  const P = new Float64Array(n * 3);
  for (let i = 0; i < n; i++) {
    const p = posOf(src[i]);
    P[i * 3] = p[0] || 0;
    P[i * 3 + 1] = p[1] || 0;
    P[i * 3 + 2] = p[2] || 0;
  }
  // the site's other inputs, summed per vertex as vertices merge
  const X = extra.map((e) => {
    const sum = new Float64Array(n * e.size);
    const cnt = new Float64Array(n);
    return { e, sum, cnt };
  });
  for (const x of X)
    for (let i = 0; i < n; i++) {
      const val = x.e.read(src[i]);
      for (let k = 0; k < x.e.size; k++) x.sum[i * x.e.size + k] = Number.isFinite(val[k]) ? val[k] : 0;
      x.cnt[i] = 1;
    }
  const nrm = extra.findIndex((e) => e.size === 3 && /normal/i.test(e.name));
  const normalOf = (i: number): number[] | null => {
    if (nrm < 0) return null;
    const x = X[nrm];
    const c = x.cnt[i] || 1;
    const v = [x.sum[i * 3] / c, x.sum[i * 3 + 1] / c, x.sum[i * 3 + 2] / c];
    const l = Math.hypot(v[0], v[1], v[2]);
    return l > 1e-9 ? [v[0] / l, v[1] / l, v[2] / l] : null;
  };

  // the quadric of every vertex: area-weighted planes of the faces that touch it
  const Q = new Float64Array(n * 10);
  const verticesOf = new Array<Set<number>>(n);
  for (let i = 0; i < n; i++) verticesOf[i] = new Set();
  for (let t = 0; t < triCount; t++) {
    const a = T[t * 3];
    const b = T[t * 3 + 1];
    const c = T[t * 3 + 2];
    if (a === b || b === c || a === c) continue;
    verticesOf[a].add(t);
    verticesOf[b].add(t);
    verticesOf[c].add(t);
  }
  const planeOf = (t: number): { nx: number; ny: number; nz: number; d: number; area: number } | null => {
    const a = T[t * 3] * 3;
    const b = T[t * 3 + 1] * 3;
    const c = T[t * 3 + 2] * 3;
    const ux = P[b] - P[a];
    const uy = P[b + 1] - P[a + 1];
    const uz = P[b + 2] - P[a + 2];
    const vx = P[c] - P[a];
    const vy = P[c + 1] - P[a + 1];
    const vz = P[c + 2] - P[a + 2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz);
    if (!(l > 1e-12) || !Number.isFinite(l)) return null;
    nx /= l;
    ny /= l;
    nz /= l;
    return { nx, ny, nz, d: nx * P[a] + ny * P[a + 1] + nz * P[a + 2], area: l / 2 };
  };
  const addPlane = (q: Float64Array, o: number, pl: { nx: number; ny: number; nz: number; d: number; area: number }) => {
    const w = pl.area;
    q[o] += w * pl.nx * pl.nx;
    q[o + 1] += w * pl.nx * pl.ny;
    q[o + 2] += w * pl.nx * pl.nz;
    q[o + 3] += w * pl.ny * pl.ny;
    q[o + 4] += w * pl.ny * pl.nz;
    q[o + 5] += w * pl.nz * pl.nz;
    q[o + 6] += w * pl.d * pl.nx;
    q[o + 7] += w * pl.d * pl.ny;
    q[o + 8] += w * pl.d * pl.nz;
    q[o + 9] += w;
  };
  for (let t = 0; t < triCount; t++) {
    const pl = planeOf(t);
    if (!pl) continue;
    for (const v of [T[t * 3], T[t * 3 + 1], T[t * 3 + 2]]) addPlane(Q, v * 10, pl);
  }

  // the error at a point: x^T A x + 2 b x + c, from the summed quadric
  const errorAt = (q: Float64Array, o: number, x: number, y: number, z: number) =>
    q[o] * x * x +
    2 * q[o + 1] * x * y +
    2 * q[o + 2] * x * z +
    q[o + 3] * y * y +
    2 * q[o + 4] * y * z +
    q[o + 5] * z * z +
    2 * q[o + 6] * x +
    2 * q[o + 7] * y +
    2 * q[o + 8] * z +
    q[o + 9];

  /** the best point to collapse two vertices to: the quadric's minimum, or the better end, or the middle */
  const placeOf = (ia: number, ib: number): { x: number; y: number; z: number; cost: number } => {
    const q = new Float64Array(10);
    for (let k = 0; k < 10; k++) q[k] = Q[ia * 10 + k] + Q[ib * 10 + k];
    const a11 = q[0];
    const a12 = q[1];
    const a13 = q[2];
    const a22 = q[3];
    const a23 = q[4];
    const a33 = q[5];
    const b1 = -q[6];
    const b2 = -q[7];
    const b3 = -q[8];
    const det = a11 * (a22 * a33 - a23 * a23) - a12 * (a12 * a33 - a23 * a13) + a13 * (a12 * a23 - a22 * a13);
    let best = { x: (P[ia * 3] + P[ib * 3]) / 2, y: (P[ia * 3 + 1] + P[ib * 3 + 1]) / 2, z: (P[ia * 3 + 2] + P[ib * 3 + 2]) / 2, cost: 0 };
    best.cost = errorAt(q, 0, best.x, best.y, best.z);
    const cand = (x: number, y: number, z: number) => {
      const c = errorAt(q, 0, x, y, z);
      if (c < best.cost) best = { x, y, z, cost: c };
    };
    if (Math.abs(det) > 1e-12) {
      const x = (b1 * (a22 * a33 - a23 * a23) - a12 * (b2 * a33 - a23 * b3) + a13 * (b2 * a23 - a22 * b3)) / det;
      const y = (a11 * (b2 * a33 - b3 * a23) - b1 * (a12 * a33 - a13 * a23) + a13 * (a12 * b3 - b2 * a13)) / det;
      const z = (a11 * (a22 * b3 - b2 * a23) - a12 * (a12 * b3 - b2 * a13) + b1 * (a12 * a23 - a22 * a13)) / det;
      if ([x, y, z].every(Number.isFinite)) {
        // a minimum far outside the edge is not a contraction of this edge: keep to the segment's own neighbourhood
        const mid = [best.x, best.y, best.z];
        const span = Math.hypot(P[ia * 3] - P[ib * 3], P[ia * 3 + 1] - P[ib * 3 + 1], P[ia * 3 + 2] - P[ib * 3 + 2]);
        if (Math.hypot(x - mid[0], y - mid[1], z - mid[2]) <= Math.max(span * 2, 1e-6)) cand(x, y, z);
      }
    }
    cand(P[ia * 3], P[ia * 3 + 1], P[ia * 3 + 2]);
    cand(P[ib * 3], P[ib * 3 + 1], P[ib * 3 + 2]);
    return best;
  };

  // the edges of the mesh, once each
  const edges = new Set<string>();
  const heap = new EdgeHeap((v) => stamp[v]);
  const stamp = new Uint32Array(n).fill(1);
  const pushEdge = (a: number, b: number) => {
    const key = a < b ? `${a},${b}` : `${b},${a}`;
    if (edges.has(key)) return;
    edges.add(key);
    if (nrm >= 0) {
      const na = normalOf(a);
      const nb = normalOf(b);
      if (na && nb && dot3(na, nb) < hardDot) return; // a hard edge keeps its crease
    }
    const p = placeOf(a, b);
    heap.push(a, b, p.cost);
  };
  for (let t = 0; t < triCount; t++) {
    const a = T[t * 3];
    const b = T[t * 3 + 1];
    const c = T[t * 3 + 2];
    if (a === b || b === c || a === c) continue;
    pushEdge(a, b);
    pushEdge(b, c);
    pushEdge(c, a);
  }

  const alive = new Uint8Array(n).fill(1);
  let aliveCount = n;
  const vertexOf = new Int32Array(n);
  for (let i = 0; i < n; i++) vertexOf[i] = i;
  const trisOf = verticesOf;
  let collapsed = 0;
  let refused = 0;

  const find = (i: number): number => {
    let r = i;
    while (vertexOf[r] !== r) r = vertexOf[r];
    let c = i;
    while (vertexOf[c] !== c) {
      const nx = vertexOf[c];
      vertexOf[c] = r;
      c = nx;
    }
    return r;
  };

  while (aliveCount > target) {
    const top = heap.pop();
    if (!top) break;
    const a = find(top.a);
    const b = find(top.b);
    if (a === b || !alive[a] || !alive[b]) continue;
    // the edge may have changed since it was pushed: a vertex that merged carries other planes now
    if (stamp[a] !== stamp[top.a] || stamp[b] !== stamp[top.b]) continue;
    const p = placeOf(a, b);
    // every triangle around b must survive the move: three distinct corners, and the same side it faced
    let ok = true;
    for (const t of trisOf[b]) {
      const before = planeOf(t);
      if (!before) continue;
      const ids = [T[t * 3], T[t * 3 + 1], T[t * 3 + 2]].map(find).map((i) => (i === b ? a : i));
      if (ids[0] === ids[1] || ids[1] === ids[2] || ids[0] === ids[2]) continue; // it goes: fewer than three corners left
      // where each corner would be after the move (the welded corner lands on the new point p)
      const corner = (i: number) => (i === a ? [p.x, p.y, p.z] : [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]);
      const A = ids.map(corner);
      const u = [A[1][0] - A[0][0], A[1][1] - A[0][1], A[1][2] - A[0][2]];
      const w = [A[2][0] - A[0][0], A[2][1] - A[0][1], A[2][2] - A[0][2]];
      const nv = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      if (Math.hypot(nv[0], nv[1], nv[2]) < 1e-12) continue; // collapsed
      // it must not turn over: the surface would fold through itself (a visible spike or an inside-out facet)
      if (nv[0] * before.nx + nv[1] * before.ny + nv[2] * before.nz < 0) {
        ok = false;
        break;
      }
    }
    if (!ok) {
      refused++;
      continue;
    }
    // collapse b into a: move a, weld the triangles, add the quadric and the inputs
    P[a * 3] = p.x;
    P[a * 3 + 1] = p.y;
    P[a * 3 + 2] = p.z;
    for (let k = 0; k < 10; k++) Q[a * 10 + k] += Q[b * 10 + k];
    for (const x of X) {
      const ca = x.cnt[a] || 1;
      const cb = x.cnt[b] || 1;
      if (x.e.pick) {
        // an id is not a quantity: the surviving vertex keeps the larger group's id
        if (cb > ca) for (let k = 0; k < x.e.size; k++) x.sum[a * x.e.size + k] = x.sum[b * x.e.size + k];
      } else for (let k = 0; k < x.e.size; k++) x.sum[a * x.e.size + k] += x.sum[b * x.e.size + k];
      x.cnt[a] = ca + cb;
    }
    for (const t of trisOf[b]) {
      for (let j = 0; j < 3; j++) if (T[t * 3 + j] === b) T[t * 3 + j] = a;
      trisOf[a].add(t);
    }
    trisOf[b].clear();
    vertexOf[b] = a;
    alive[b] = 0;
    aliveCount--;
    collapsed++;
    stamp[a]++;
    // the edges of a changed vertex are pushed again at their new cost
    const nbrs = new Set<number>();
    for (const t of trisOf[a])
      for (let j = 0; j < 3; j++) {
        const v = find(T[t * 3 + j]);
        if (v !== a) nbrs.add(v);
      }
    for (const v of nbrs) {
      if (nrm >= 0) {
        const na = normalOf(a);
        const nb = normalOf(v);
        if (na && nb && dot3(na, nb) < hardDot) continue;
      }
      heap.push(a, v, placeOf(a, v).cost);
    }
  }

  // the surviving vertices, in the order the site's mesh first used them
  const outOf = new Int32Array(n).fill(-1);
  const pos: number[] = [];
  for (let i = 0; i < n; i++) {
    if (find(i) !== i || !alive[i]) continue;
    outOf[i] = pos.length / 3;
    pos.push(Math.round(P[i * 3] * 1e4) / 1e4, Math.round(P[i * 3 + 1] * 1e4) / 1e4, Math.round(P[i * 3 + 2] * 1e4) / 1e4);
  }
  const idx: number[] = [];
  const seen = new Set<string>();
  for (let t = 0; t < triCount; t++) {
    const a = outOf[find(T[t * 3])];
    const b = outOf[find(T[t * 3 + 1])];
    const c = outOf[find(T[t * 3 + 2])];
    if (a < 0 || b < 0 || c < 0 || a === b || b === c || a === c) continue;
    const key = `${a},${b},${c}`;
    if (seen.has(key)) continue;
    seen.add(key);
    idx.push(a, b, c);
  }
  const attrs: Record<string, { size: number; data: number[] }> = {};
  extra.forEach((e, j) => {
    const x = X[j];
    const data: number[] = [];
    for (let i = 0; i < n; i++) {
      if (find(i) !== i || !alive[i]) continue;
      const c = x.cnt[i] || 1;
      // an id is not averaged: the surviving vertex keeps the id of the group it came from
      for (let k = 0; k < e.size; k++) data.push(e.pick ? Math.round(x.sum[i * e.size + k]) : Math.round((x.sum[i * e.size + k] / c) * 1e5) / 1e5);
    }
    attrs[e.name] = { size: e.size, data };
  });
  return {
    pos,
    idx,
    ...(extra.length ? { attrs } : {}),
    from: n,
    to: pos.length / 3,
    collapsed,
    refused,
  };
}
