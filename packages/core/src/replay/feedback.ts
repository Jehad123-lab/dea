/**
 * Round 78 (P2 of the Playback plan): a feedback loop read from the recording, so the kit runs it live instead of replaying a
 * frozen pointer tape.
 *
 * A site's paint simulation (lusion.co's `ScreenPaint`) is a ping-pong: one pass reads an image, paints into it and draws the
 * result into the other of a pair of framebuffers; the next frame reads that one and paints the first. The recording keeps two
 * frames for exactly this reason — the read/write order of a simulation needs two — so the loop is visible in the recording
 * itself: the same draw writes framebuffer A reading B on one frame and writes B reading A on the next. A pass that reads the
 * image it writes is the same thing in one framebuffer. Nothing is inferred from a name: the evidence is the recorded target
 * and the recorded sampler bindings of the same draw in two frames.
 *
 * What the kit does with it: the pass keeps running forward on the live render targets (it always did), and its pointer
 * uniforms follow the live pointer (replay/runner.ts), so the paint follows the mouse instead of the recorded tape. When no
 * pointer has moved yet, the recorded values stay and the picture is the one DEA scored.
 */

export interface FeedbackDraw {
  op?: string;
  material?: number;
  pass?: number;
  target?: number | null;
  /** the draw's uniforms as the step had them: sampler uniforms carry the texture they bound ({ tex, kind }) */
  uniforms?: Record<string, unknown>;
}

export interface FeedbackPass {
  /** the render graph's pass index */
  pass: number;
  /** index into `materials` */
  material: number;
  /** the program the pass draws with */
  program: number;
  /** the framebuffer it writes on the recorded (last) frame */
  target: number;
  /** for a ping-pong pair, the framebuffer it reads and the next frame writes */
  pair: number | null;
  /** the textures it reads that its own target (or its pair) wrote */
  reads: number[];
  mode: 'self' | 'pingpong';
  /** uniforms whose value differs between the two recorded frames (a simulation moves its own state) */
  moved: number;
}

interface FbRef {
  id: number;
  atts: Array<{ a: number; tex?: number }>;
}

const isColor = (a: number): boolean => a >= 0x8ce0 && a <= 0x8cef;

/** the textures a framebuffer's colour attachments hold */
export function attachedTextures(fb: FbRef | undefined): number[] {
  if (!fb) return [];
  return fb.atts.filter((a) => isColor(a.a) && a.tex != null).map((a) => a.tex as number);
}

/** the textures a draw sampled: its sampler uniforms, as the step had them and as its material carries them */
export function sampledTextures(samplers: Record<string, unknown> | undefined): number[] {
  const out: number[] = [];
  const add = (v: unknown): void => {
    if (v && typeof v === 'object' && 'tex' in (v as Record<string, unknown>)) {
      const t = Number((v as { tex?: unknown }).tex);
      if (Number.isFinite(t) && t > 0) out.push(t);
    }
  };
  for (const v of Object.values(samplers ?? {})) {
    if (Array.isArray(v)) for (const x of v) add(x);
    else add(v);
  }
  return [...new Set(out)];
}

const sig = (v: unknown): string => (v && typeof v === 'object' ? JSON.stringify(v) : String(v));

/**
 * Read the feedback loops out of a rebuilt pipeline's own frames. `frames` are the recorded frames in order; the last one is
 * the recorded moment, and a ping-pong is read between the last two (the two the recording keeps a simulation's order with).
 */
export function detectFeedback(p: {
  frames: Array<{ steps: FeedbackDraw[] }>;
  materials: Array<{ program?: number; uniforms?: Record<string, unknown> }>;
  resources: { framebuffers: FbRef[] };
}): FeedbackPass[] {
  const fbs = new Map(p.resources.framebuffers.map((f) => [f.id, f]));
  const frames = p.frames;
  if (!frames.length) return [];
  const out: FeedbackPass[] = [];
  const seen = new Set<number>();
  // which (material, occurrence) a draw is, so the same draw is compared across frames
  const keyed = (steps: FeedbackDraw[]): Array<{ key: string; d: FeedbackDraw }> => {
    const occ = new Map<number, number>();
    const rows: Array<{ key: string; d: FeedbackDraw }> = [];
    for (const d of steps) {
      if (d.op !== 'draw' || d.material == null) continue;
      const k = occ.get(d.material) ?? 0;
      occ.set(d.material, k + 1);
      rows.push({ key: `${d.material}#${k}`, d });
    }
    return rows;
  };
  const last = keyed(frames[frames.length - 1].steps);
  const prev = frames.length > 1 ? new Map(keyed(frames[frames.length - 2].steps).map((r) => [r.key, r.d])) : new Map();
  for (const { key, d } of last) {
    const target = d.target ?? null;
    if (target == null) continue;
    const mat = p.materials[d.material as number] ?? {};
    const readLast = sampledTextures({ ...(mat.uniforms ?? {}), ...(d.uniforms ?? {}) });
    const own = attachedTextures(fbs.get(target));
    // (1) the pass reads the image it writes: a simulation in one framebuffer
    const selfRead = readLast.filter((t) => own.includes(t));
    if (selfRead.length) {
      const pass = d.pass ?? -1;
      if (seen.has(pass)) continue;
      seen.add(pass);
      out.push({
        pass,
        material: d.material as number,
        program: Number(mat.program ?? -1),
        target,
        pair: null,
        reads: selfRead,
        mode: 'self',
        moved: movedUniforms(prev.get(key), d),
      });
      continue;
    }
    // (2) ping-pong: this draw read the other buffer's image on the frame before and wrote that one, and reads this one now
    const before = prev.get(key);
    const prevTarget = before?.target ?? null;
    if (before && prevTarget != null && prevTarget !== target) {
      const readBefore = sampledTextures({ ...(mat.uniforms ?? {}), ...(before.uniforms ?? {}) });
      const prevOwn = attachedTextures(fbs.get(prevTarget));
      const wroteThenReadNow = prevOwn.filter((t) => readLast.includes(t));
      const wroteNowReadThen = own.filter((t) => readBefore.includes(t));
      if (wroteThenReadNow.length && wroteNowReadThen.length) {
        const pass = d.pass ?? -1;
        if (seen.has(pass)) continue;
        seen.add(pass);
        out.push({
          pass,
          material: d.material as number,
          program: Number(mat.program ?? -1),
          target,
          pair: prevTarget,
          reads: [...new Set([...wroteThenReadNow, ...wroteNowReadThen])],
          mode: 'pingpong',
          moved: movedUniforms(before, d),
        });
      }
    }
  }
  return out;
}

/** how many of a draw's uniforms differ between two frames: a simulation writes its own state every frame */
function movedUniforms(a: FeedbackDraw | undefined, b: FeedbackDraw): number {
  if (!a) return 0;
  const ua = a.uniforms ?? {};
  const ub = b.uniforms ?? {};
  let n = 0;
  for (const k of new Set([...Object.keys(ua), ...Object.keys(ub)])) if (sig(ua[k]) !== sig(ub[k])) n++;
  return n;
}
