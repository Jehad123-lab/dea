// Round 84: one stand-in per mesh, however many programs draw it; and a stand-in budget that keeps a rounded tube smooth.
import { describe, expect, it } from 'vitest';
import { buildGraph, type CaptureDoc, type Cmd, type FrameState } from '../src/replay/graph.ts';
import { type InputMap, mapProbePrograms } from '../src/replay/inputs.ts';
import { openEdges, rebuildPipeline, STANDIN_DETAIL } from '../src/replay/rebuild.ts';

// ---- a recording with one mesh drawn twice: once with its normals, once without (a far/black pass on an unlit program) ----
const bin: number[] = [];
const put = (bytes: Uint8Array) => {
  while (bin.length % 8) bin.push(0);
  const o = bin.length;
  bin.push(...bytes);
  return o;
};
const f32 = (a: number[]) => new Uint8Array(new Float32Array(a).buffer);
const u16 = (a: number[]) => new Uint8Array(new Uint16Array(a).buffer);

const N = 40; // 41 x 41 vertices: 1681 x 12 bytes, past the 16 KB a helper quad stays under
const pos: number[] = [];
const nrm: number[] = [];
for (let j = 0; j <= N; j++)
  for (let i = 0; i <= N; i++) {
    // a rounded bump, so the mesh has curvature the vertex budget has to pay for
    const x = i / N - 0.5;
    const y = j / N - 0.5;
    const z = Math.cos(Math.hypot(x, y) * Math.PI) * 0.5;
    pos.push(x, y, z);
    nrm.push(0, 0, 1);
  }
const idx: number[] = [];
for (let j = 0; j < N; j++)
  for (let i = 0; i < N; i++) {
    const a = j * (N + 1) + i;
    const b = a + 1;
    const c = a + N + 2;
    const d = a + N + 1;
    idx.push(a, b, c, a, c, d);
  }
const posO = put(f32(pos));
const nrmO = put(f32(nrm));
const idxO = put(u16(idx));

const loc = (p: number, n: string) => ({ $: 'loc', p, n });
const view = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, -5, 1];
const proj = [1.5, 0, 0, 0, 0, 2, 0, 0, 0, 0, -1.002, -1, 0, 0, -0.2, 0];
const model = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const state = (): FrameState => ({
  en: { [0x0be2]: false, [0x0b71]: false, [0x0c11]: false },
  p: { [0x0ba2]: [0, 0, 64, 36], [0x0b72]: true, [0x80c9]: 1, [0x80c8]: 0, [0x80cb]: 1, [0x80ca]: 0 },
  program: 0,
  arrayBuffer: 0,
  vao: 0,
  drawFb: 0,
  readFb: 0,
  rb: 0,
  activeTexture: 0x84c0,
  units: [],
  defaultVao: { attrs: [], el: 0 },
});
const cmds: Cmd[] = [
  ['bindFramebuffer', 0x8d40, null],
  ['viewport', 0, 0, 64, 36],
  ['clear', 0x4100],
  ['useProgram', { $: 'prog', id: 2 }],
  ['uniformMatrix4fv', loc(2, 'modelMatrix'), false, { $: 'bin', o: put(f32(model)), l: 64, t: 'Float32Array' }],
  ['bindVertexArray', { $: 'vao', id: 8 }],
  ['drawElements', 4, idx.length, 0x1403, 0],
  ['useProgram', { $: 'prog', id: 3 }],
  ['uniformMatrix4fv', loc(3, 'modelMatrix'), false, { $: 'bin', o: put(f32(model)), l: 64, t: 'Float32Array' }],
  ['bindVertexArray', { $: 'vao', id: 9 }],
  ['drawElements', 4, idx.length, 0x1403, 0],
];
const BIN = Uint8Array.from(bin);
const doc: CaptureDoc = {
  version: 2,
  canvas: { w: 64, h: 36, cssW: 64, cssH: 36, x: 0, y: 0, style: {} },
  dpr: 1,
  attrs: {},
  extensions: [],
  snap: {
    buffers: [
      { id: 20, kind: 'array', usage: 0x88e4, o: posO, l: pos.length * 4 },
      { id: 22, kind: 'array', usage: 0x88e4, o: nrmO, l: nrm.length * 4 },
      { id: 21, kind: 'element', usage: 0x88e4, o: idxO, l: idx.length * 2 },
    ],
    textures: [],
    programs: [
      {
        id: 2,
        shaders: [{ type: 0x8b31, src: 'uniform mat4 modelMatrix, viewMatrix, projectionMatrix; attribute vec3 position; attribute vec3 normal;' }],
        attribs: [
          { name: 'position', type: 0x8b51, size: 1, loc: 0 },
          { name: 'normal', type: 0x8b51, size: 1, loc: 1 },
        ],
        uniforms: [
          { name: 'modelMatrix', type: 0x8b5c, v: model },
          { name: 'viewMatrix', type: 0x8b5c, v: view },
          { name: 'projectionMatrix', type: 0x8b5c, v: proj },
        ],
      },
      {
        id: 3,
        shaders: [{ type: 0x8b31, src: 'uniform mat4 modelMatrix; attribute vec3 position; void main() { gl_Position = modelMatrix * vec4(position, 1.0); }' }],
        attribs: [{ name: 'position', type: 0x8b51, size: 1, loc: 0 }],
        uniforms: [{ name: 'modelMatrix', type: 0x8b5c, v: model }],
      },
    ],
    renderbuffers: [],
    samplers: [],
    framebuffers: [],
    vaos: [
      {
        id: 8,
        attrs: [
          { i: 0, en: true, size: 3, type: 0x1406, norm: false, stride: 0, off: 0, buf: 20 },
          { i: 1, en: true, size: 3, type: 0x1406, norm: false, stride: 0, off: 0, buf: 22 },
        ],
        el: 21,
      },
      { id: 9, attrs: [{ i: 0, en: true, size: 3, type: 0x1406, norm: false, stride: 0, off: 0, buf: 20 }], el: 21 },
    ],
  },
  frames: [{ state: state(), cmds, ms: 16, ts: 1000 }],
  errors: [],
  overflow: false,
  binBytes: 0,
  url: 'https://example.com',
  at: '2026-12-03T00:00:00Z',
  contexts: 1,
};

type BuildOpts = Omit<NonNullable<Parameters<typeof rebuildPipeline>[2]>, 'data'>;
const build = (extra: BuildOpts = {}) => {
  const d = structuredClone(doc);
  d.graph = buildGraph(d, BIN);
  return rebuildPipeline(d, new Uint8Array(BIN), { data: 'data.bin', ownAssets: true, ...extra });
};
type Step = { material: number; proxy?: { pos: number[]; idx: number[]; attrs?: Record<string, { size: number; data: number[] }> } };
const standIns = (r: ReturnType<typeof build>): Step[] =>
  r.pipeline.frames.flatMap((f) => f.steps.filter((s) => s.op === 'draw' && (s as Step).proxy)) as unknown as Step[];

describe('Round 84: one mesh drawn by two programs is one stand-in', () => {
  it('both programs get the same vertices and triangles; only the inputs each one reads', () => {
    const r = build();
    const steps = standIns(r);
    expect(steps).toHaveLength(2);
    // the lit program read a normal, the unlit one did not
    expect(steps[0].proxy?.attrs?.normal).toBeDefined();
    expect(steps[1].proxy?.attrs?.normal).toBeUndefined();
    // …and the shape is the same one: the far copy cannot poke through the near one
    expect(steps[1].proxy?.pos).toEqual(steps[0].proxy?.pos);
    expect(steps[1].proxy?.idx).toEqual(steps[0].proxy?.idx);
    const info = r.stats.standIns ?? [];
    expect(info).toHaveLength(2);
    expect(info[0].method).toBe('simplify');
    expect(info[1].method).toBe('simplify');
    expect(info[0].standInVertices).toBe(info[1].standInVertices);
    // the budget is the group's, not each program's: the pay for the hard edge is counted once
    expect(info[0].collapsed).toBe(info[1].collapsed);
    expect(info[0].kept).toContain('normal');
    expect(info[1].kept).toEqual([]);
  });

  it('adds no hole to the surface, and keeps the stand-in well under the site’s vertex count', () => {
    const r = build();
    const info = r.stats.standIns ?? [];
    // this fixture is a sheet, so its own border is open: the stand-in may keep that border and add none of its own
    const border = openEdges(idx);
    expect(border).toBeGreaterThan(0);
    for (const s of info) {
      expect(s.holes).toBeLessThanOrEqual(border);
      expect(s.standInVertices).toBeGreaterThan(64);
      expect(s.standInVertices).toBeLessThan(1681);
    }
  });

  it('STANDIN_DETAIL raises the budget, and never past the site’s own mesh', () => {
    const one = build({ standInDetail: 1 }).stats.standIns ?? [];
    const three = build({ standInDetail: STANDIN_DETAIL }).stats.standIns ?? [];
    const many = build({ standInDetail: 100 }).stats.standIns ?? [];
    expect(STANDIN_DETAIL).toBe(3);
    expect(three[0].standInVertices).toBeGreaterThan(one[0].standInVertices * 2);
    // a tube the budget of 1 turned into facets keeps its curve at 3
    expect(three[0].standInVertices).toBeLessThan(1681);
    expect(many[0].standInVertices).toBeLessThanOrEqual(1680);
  });
});

describe('Round 84: a probed program is the recording’s program that compiled the same source', () => {
  const input = (program: number, uniform: string, component = 0): InputMap => ({
    program,
    uniform,
    component,
    kind: 'pointer',
    axis: 'x',
    scale: 1,
    offset: 0,
    k: 1,
    r: 0.99,
    source: 'measured',
  });
  const programs = [
    { id: 158, hash: 'aaaa' },
    { id: 176, hash: 'bbbb' },
    { id: 179, hash: 'bbbb' },
    { id: 204, hash: undefined },
  ];

  it('moves a channel from the probe’s id to the recording’s, by the shader it compiled', () => {
    const r = mapProbePrograms([input(14, 'u_drawTo')], { '14': 'aaaa' }, programs);
    expect(r.inputs).toHaveLength(1);
    expect(r.inputs[0]).toMatchObject({ program: 158, uniform: 'u_drawTo' });
    expect(r.mapped).toBe(1);
    expect(r.same).toBe(0);
    expect(r.missed.size).toBe(0);
  });

  it('applies a channel to every program that compiled the same source', () => {
    const r = mapProbePrograms([input(85, 'projectionMatrix#0')], { '85': 'bbbb' }, programs);
    expect(r.inputs.map((m) => m.program)).toEqual([176, 179]);
    expect(r.mapped).toBe(1);
  });

  it('leaves a channel whose program the recording never compiled, and counts it', () => {
    const r = mapProbePrograms([input(7, 'u_x'), input(14, 'u_drawTo')], { '7': 'ffff', '14': 'aaaa' }, programs);
    expect(r.inputs.map((m) => m.program)).toEqual([7, 158]);
    expect(r.mapped).toBe(1);
    expect([...r.missed]).toEqual([7]);
  });

  it('leaves a channel alone when the capture carries no program hashes (made before Round 84)', () => {
    const r = mapProbePrograms([input(14, 'u_drawTo')], undefined, programs);
    expect(r.inputs[0].program).toBe(14);
    expect(r.mapped).toBe(0);
    expect([...r.missed]).toEqual([14]);
  });

  it('keeps an id that already matches the recording', () => {
    const r = mapProbePrograms([input(158, 'u_drawTo')], { '158': 'aaaa' }, programs);
    expect(r.inputs[0].program).toBe(158);
    expect(r.same).toBe(1);
  });
});
