/**
 * Round 78 (P2 of the Playback plan): `report/motion.md` — what a kit moves and what it holds.
 *
 * A kit plays a simulation, a clock, a ramp, a matrix tape, the live pointer, the live scroll or a feedback loop, and pins
 * everything else at the scored frame. Which is which was only in the pipeline: a uniform that differed between the recorded
 * frames and was not covered by anything was simply held, and nothing said so. This module reads the rebuilt pipeline the kit
 * ships and names every channel by where it is, how it moves and where its value came from, with the pinned ones first, so
 * nothing held is hidden.
 *
 * Every value keeps its source tag, the same vocabulary as the rest of DEA: `captured` (read out of the recording),
 * `measured` (read from a second load of the page or computed from samples), `decoded` (read from the site's own code),
 * `glue` (DEA's own wiring) and `guess` (nothing above: never used for a value here).
 */

import { type CssMotionChannel, type CssMotionSource, cssMotionChannels, unmeasuredLine } from './clock.ts';
import type { PipelineDoc } from './rebuild.ts';

export type SourceTag = 'captured' | 'decoded' | 'measured' | 'glue' | 'guess';

export interface ChannelRow {
  /** the uniform, matrix or channel name */
  name: string;
  /** the program it belongs to */
  program: number;
  /** what draws it (a material name, a pass role) */
  where: string;
  source: SourceTag;
  /** one line on what it does */
  detail: string;
}

export interface MotionChannels {
  site: string;
  target: string;
  frames: number;
  /** Round 87: the intro tape (the page's own clock from its load to the recorded moment), when the kit has one */
  intro: import('./intro.ts').IntroTape | null;
  /** values the kit pins at the scored frame, by name */
  held: ChannelRow[];
  /** values that move on their own: clocks, ramps, matrix tapes, inputs, the pointer tape */
  animated: ChannelRow[];
  /** ramps measured to repeat, with their period */
  loops: ChannelRow[];
  /** feedback passes run live */
  feedback: ChannelRow[];
  /** matrix channels on the time tape */
  matrices: ChannelRow[];
  /** Round 81: uniforms set once per draw, each draw with its own measured series */
  perDraw: ChannelRow[];
  /** the pointer/scroll/viewport inputs the kit follows */
  inputs: ChannelRow[];
  /**
   * Round 88 (Phase B): the site's own CSS motion — transitions, animations, @keyframes — with the timing the design run read.
   * None of it is stepped by the fixed clock, so none of it is measured in the score; naming it here is what keeps the score
   * from reading as if it covered them.
   */
  unmeasured: CssMotionChannel[];
  counts: {
    held: number;
    clocks: number;
    ramps: number;
    loops: number;
    matrices: number;
    perDraw: number;
    feedback: number;
    inputs: number;
    tapeFrames: number;
    scrollStops: number;
  };
}

interface Step {
  op?: string;
  material?: number;
  pass?: number;
  camera?: number | null;
  model?: number[];
  uniforms?: Record<string, unknown>;
  tk?: Record<string, string | number>;
}

const plain = (v: unknown): boolean => typeof v === 'number' || (Array.isArray(v) && v.every((x) => typeof x === 'number'));
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const text = (v: unknown): string => {
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : String(Math.round(v * 1000) / 1000);
  if (Array.isArray(v)) return `[${v.map((x) => (Number.isInteger(x) ? String(x) : String(Math.round(x * 1000) / 1000))).join(', ')}]`;
  return String(v);
};

/**
 * Every channel of the pipeline, from the pipeline itself. `held` is what the live pin freezes: a uniform, a camera or a model
 * matrix whose value differs between the recorded frames and that no clock, ramp, input, pointer-tape fit, DOM box, feedback
 * pass or matrix channel moves.
 */
export function motionChannels(p: PipelineDoc, opts: { site?: string; target?: string; css?: CssMotionSource | null } = {}): MotionChannels {
  const materials = p.materials ?? [];
  const progOf = (mi: number): number => Number(materials[mi]?.program ?? -1);
  const nameOf = (mi: number): string => {
    const m = materials[mi];
    if (!m) return `material ${mi}`;
    return m.name && m.name !== 'RawShaderMaterial' ? m.name : `program #${m.program}`;
  };
  const covered = new Set<string>();
  const cover = (program: number, uniform: string): void => {
    covered.add(`${program}|${uniform}`);
  };
  for (const c of p.clocks ?? []) cover(c.program, c.uniform);
  for (const r of p.ramps ?? []) cover(r.program, r.uniform);
  for (const m of p.inputs ?? []) cover(m.program, m.uniform);
  for (const u of (p.tape?.uniforms ?? []) as Array<{ p: number; n: string }>) cover(u.p, u.n);
  // Round 81: a per-draw channel covers its uniform on its program: the kit writes each draw's own measured value
  for (const c of p.perDraw ?? []) cover(c.program, c.uniform);
  for (const b of p.domBoxes ?? []) {
    if (b.xy) cover(b.program, b.xy);
    if (b.wh) cover(b.program, b.wh);
  }
  // a matrix channel covers its uniform on its whole program (the runner sets it on the camera or the draw)
  const matCover = new Map<number, Set<string>>();
  for (const ch of p.matrixTape ?? []) {
    const s = matCover.get(ch.program) ?? new Set<string>();
    s.add(ch.uniform);
    matCover.set(ch.program, s);
    if (ch.kind === 'model' || ch.kind === 'modelview') cover(ch.program, 'modelMatrix');
    if (ch.kind === 'modelview') cover(ch.program, 'modelViewMatrix');
    if (ch.kind === 'view') cover(ch.program, 'viewMatrix');
    if (ch.kind === 'projection') cover(ch.program, 'projectionMatrix');
  }

  const held: ChannelRow[] = [];
  const seen = new Map<string, ChannelRow>();
  const frames = p.frames ?? [];
  if (frames.length > 1 && !p.loop) {
    // the draws of the last frame, and of every earlier one, by (material, occurrence)
    const keyed = (steps: Step[]): Map<string, Step> => {
      const occ = new Map<number, number>();
      const rows = new Map<string, Step>();
      for (const d of steps) {
        if (d.op !== 'draw' || d.material == null) continue;
        const k = occ.get(d.material) ?? 0;
        occ.set(d.material, k + 1);
        rows.set(`${d.material}#${k}`, d);
      }
      return rows;
    };
    const last = keyed(frames[frames.length - 1].steps as Step[]);
    for (let fi = 0; fi < frames.length - 1; fi++) {
      const before = keyed(frames[fi].steps as Step[]);
      for (const [key, L] of last) {
        const B = before.get(key);
        if (!B) continue;
        const mi = L.material as number;
        const prog = progOf(mi);
        for (const [name, v] of Object.entries(L.uniforms ?? {})) {
          if (!plain(v)) continue;
          const b = (B.uniforms ?? {})[name];
          if (b === undefined || same(b, v)) continue;
          if (covered.has(`${prog}|${name}`)) continue;
          const id = `${prog}|${name}|${mi}`;
          if (seen.has(id)) continue;
          const row: ChannelRow = {
            name,
            program: prog,
            where: nameOf(mi),
            source: 'captured',
            detail: `differs between frame ${fi + 1} and the scored frame ${frames.length} (${text(b)} → ${text(v)}); held at the scored value`,
          };
          seen.set(id, row);
          held.push(row);
        }
        if (L.camera != null && B.camera != null && L.camera !== B.camera && !matCover.get(prog)?.has('viewMatrix')) {
          const id = `${prog}|viewMatrix|${mi}`;
          if (!seen.has(id)) {
            const row: ChannelRow = {
              name: 'viewMatrix',
              program: prog,
              where: nameOf(mi),
              source: 'captured',
              detail: `the camera moved between frame ${fi + 1} and the scored frame ${frames.length}; no matrix channel covers it, so it is held`,
            };
            seen.set(id, row);
            held.push(row);
          }
        }
        if (L.model && B.model && !same(L.model, B.model) && !matCover.get(prog)?.has('modelMatrix')) {
          const id = `${prog}|modelMatrix|${mi}|${key}`;
          if (!seen.has(id)) {
            const row: ChannelRow = {
              name: `modelMatrix (${key})`,
              program: prog,
              where: nameOf(mi),
              source: 'captured',
              detail: `the model moved between frame ${fi + 1} and the scored frame ${frames.length}; no matrix channel covers it, so it is held`,
            };
            seen.set(id, row);
            held.push(row);
          }
        }
      }
    }
  }

  const animated: ChannelRow[] = [];
  // Round 87: with an intro tape every time is on the page's own clock, so a channel's detail says where it starts plays
  // @evidence glue: the wording only — every number in it is the channel's own stored sample times
  const clockText = (t0: number, t1: number): string =>
    p.intro ? `from ${(t0 / 1000).toFixed(1)} s to ${(t1 / 1000).toFixed(1)} s of the page's clock` : `${(t1 / 1000).toFixed(1)} s from the recorded moment`;
  for (const c of p.clocks ?? [])
    animated.push({
      name: c.uniform,
      program: c.program,
      where: nameOf(materials.findIndex((m) => m.program === c.program)),
      source: 'measured',
      detail: `clock: ${text(c.base)} + ${text(c.rate)} per ms of real time`,
    });
  const loops: ChannelRow[] = [];
  for (const r of p.ramps ?? []) {
    const last = r.vv && r.vv.length ? r.vv[r.vv.length - 1].map((x) => text(x)).join(', ') : text(r.v[r.v.length - 1]);
    const kind = r.vv && r.vv.length ? `a vec${r.k ?? r.vv[0].length} ` : '';
    const row: ChannelRow = {
      name: r.uniform,
      program: r.program,
      where: nameOf(materials.findIndex((m) => m.program === r.program)),
      source: 'measured',
      detail: `ramp: ${kind}${clockText(r.t[0] ?? 0, r.t[r.t.length - 1] ?? 0)}, then ${r.lp ? `loops at its measured period` : `holds ${last}`}`,
    };
    if (r.lp) {
      loops.push({ ...row, detail: `loop: repeats every ${Math.round(r.lp)} ms (measured), playing round from the recorded moment` });
      row.detail = `ramp + loop: ${Math.round(r.lp)} ms period, plays round and round`;
    }
    animated.push(row);
  }
  const matrices: ChannelRow[] = (p.matrixTape ?? []).map((ch) => ({
    name: ch.uniform,
    program: ch.program,
    where: nameOf(materials.findIndex((m) => m.program === ch.program)),
    source: ch.src,
    detail: `${ch.kind} matrix${ch.cam != null ? ` of camera ${ch.cam}` : ''}${ch.k > 0 ? ` of draw ${ch.k}${ch.pk ? ' in its program' : ''}` : ''} over ${ch.t.length} samples ${clockText(ch.t[0] ?? 0, ch.t[ch.t.length - 1] ?? 0)} (${ch.n === 16 ? '4x4' : '3x3'}, fit ${ch.fit}${ch.carriedFrom != null ? `; the same ${ch.kind === 'view' ? 'camera' : 'object'} as program #${ch.carriedFrom}, which draws it in a space one translation away: carried so both move together` : ''})`,
  }));
  const feedback: ChannelRow[] = (p.feedback ?? []).map((f) => ({
    name: `pass ${f.pass} (${f.mode})`,
    program: f.program,
    where: nameOf(f.material),
    source: 'measured',
    detail:
      f.mode === 'pingpong'
        ? `ping-pong between framebuffers ${f.pair} and ${f.target}, ${f.moved} uniform(s) move per frame; runs live on the live targets, its pointer uniforms follow the live pointer`
        : `reads the image it writes (framebuffer ${f.target}), ${f.moved} uniform(s) move per frame; runs live, its pointer uniforms follow the live pointer`,
  }));
  const inputs: ChannelRow[] = (p.inputs ?? []).map((m) => ({
    name: `${m.uniform}.${m.component}`,
    program: m.program,
    where: nameOf(materials.findIndex((x) => x.program === m.program)),
    source: m.source === 'measured' ? 'measured' : m.source === 'name' ? 'decoded' : 'glue',
    detail: `${m.kind}${m.axis ? ` (${m.axis})` : ''}: value = recorded + ${text(m.scale)} x (live − recorded)`,
  }));
  // Round 81: the per-draw tape: a uniform set once per object, each draw with its own measured series
  const perDraw: ChannelRow[] = (p.perDraw ?? []).map((c) => {
    const start = Math.min(...c.draws.map((d) => d.t[0] ?? 0));
    const end = Math.max(0, ...c.draws.map((d) => d.t[d.t.length - 1] ?? 0));
    return {
      name: c.uniform,
      program: c.program,
      where: nameOf(materials.findIndex((m) => m.program === c.program)),
      source: 'measured' as const,
      detail: `per draw: ${c.draws.length} draw${c.draws.length === 1 ? '' : 's'} (of ${c.draws[c.draws.length - 1].o + 1}) each with its own measured series, ${c.k === 1 ? 'a scalar' : `${c.k} component${c.k === 1 ? '' : 's'}`}, over ${clockText(start, end)}; each draw's recorded value is the anchor`,
    };
  });

  return {
    site: opts.site ?? '',
    target: opts.target ?? '',
    frames: frames.length,
    intro: p.intro ?? null,
    held,
    animated,
    loops,
    feedback,
    matrices,
    perDraw,
    inputs,
    unmeasured: cssMotionChannels(opts.css, { max: 60 }),
    counts: {
      held: held.length,
      clocks: (p.clocks ?? []).length,
      ramps: (p.ramps ?? []).length,
      loops: loops.length,
      matrices: matrices.length,
      perDraw: perDraw.length,
      feedback: feedback.length,
      inputs: inputs.length,
      tapeFrames: p.tape ? p.tape.n : 0,
      scrollStops: p.scroll ? p.scroll.stops.length : 0,
    },
  };
}

const esc = (s: string): string => s.replace(/\|/g, '\\|');

/** `report/motion.md`: the channels above, held first, every name with its source. */
export function renderMotionChannelsMd(m: MotionChannels): string {
  const L: string[] = [];
  L.push('# Motion: what the kit moves and what it holds', '');
  L.push(`- site: ${m.site || '?'}${m.target ? ` · kit: ${m.target}` : ''} · ${m.frames} recorded frame(s)`);
  L.push(
    `- **${m.counts.held}** held at the scored frame · ${m.counts.clocks} clock(s) · ${m.counts.ramps} ramp(s) (${m.counts.loops} looping) · **${m.counts.matrices}** matrix channel(s) on the time tape · ${m.counts.perDraw} per-draw channel(s) · ${m.counts.feedback} live feedback pass(es) · ${m.counts.inputs} live input(s) · pointer tape ${m.counts.tapeFrames} frame(s) · scroll tape ${m.counts.scrollStops} stop(s) · ${m.unmeasured.length} CSS channel(s) the clock cannot step`,
  );
  // Round 87: the intro line, before anything about the steady state: what the kit plays before the recorded moment
  L.push(
    `- ${m.intro ? `**intro**: plays from ${(m.intro.from / 1000).toFixed(1)} s of the page's own load to the recorded moment at ${(m.intro.ms / 1000).toFixed(1)} s${m.intro.firstMoveMs != null ? ` (movement measured from ${(m.intro.firstMoveMs / 1000).toFixed(1)} s)` : ''}, then hands over to the steady-state tapes${m.intro.ms > 0 ? ` — with the intro, every time in this report is ms on the page's own clock` : ''}` : '**intro**: none measured — the kit opens on the recorded moment'}`,
    '',
  );
  L.push(
    "- every value says where it came from: **captured** (the recording), **measured** (a second load of the page, or computed from samples), **decoded** (the site's own code), **glue** (DEA's wiring).",
  );
  L.push('');
  const table = (rows: ChannelRow[]): string[] => {
    const out = ['| channel | program | where | source | what it does |', '|---|---|---|---|--- |'];
    for (const r of rows) out.push(`| \`${esc(r.name)}\` | ${r.program} | ${esc(r.where)} | ${r.source} | ${esc(r.detail)} |`);
    return out;
  };
  L.push(`## Held at the scored frame (${m.held.length})`, '');
  if (m.held.length) {
    L.push(
      'These differ between the recorded frames and nothing in the kit moves them: they keep the value of the frame DEA scored. This is the list that used to be invisible.',
      '',
    );
    L.push(...table(m.held));
  } else
    L.push(
      'Nothing is held: every value that differs between the recorded frames is moved by a clock, a ramp, an input, a matrix channel or a feedback pass.',
      '',
    );
  L.push('');
  L.push(`## Animated (${m.animated.length})`, '');
  if (m.animated.length) L.push(...table(m.animated));
  else L.push('Nothing moves on its own: the kit is the scored frame (no clock, ramp, input or matrix channel was found).');
  L.push('');
  L.push(`## Looping ramps (${m.loops.length})`, '');
  if (m.loops.length) {
    L.push('A ramp that repeats plays round and round at the period measured from its samples, instead of reaching its last value and holding there.', '');
    L.push(...table(m.loops));
  } else L.push('No ramp repeats: each one plays once and holds its last value.');
  L.push('');
  L.push(`## Matrix time tape (${m.matrices.length})`, '');
  if (m.matrices.length) {
    L.push(
      "Camera and model matrices recorded over time and played on the kit's clock (measured: the live trace's own series; captured: the recording's timed frames). The recorded matrix anchors each channel, so the scored frame is unchanged.",
      '',
    );
    L.push(...table(m.matrices));
    const stuck = m.held.filter((h) => /viewMatrix|projectionMatrix|modelMatrix|modelViewMatrix|normalMatrix/.test(h.name));
    if (stuck.length) L.push('', `Still held (no channel covers them): ${stuck.map((s) => `\`${s.name}\` on program ${s.program}`).join(', ')}`);
  } else L.push('No matrix channel: cameras and model matrices are held at the scored frame (no time series of them was read).');
  L.push('');
  L.push(`## Per-draw time tape (${m.perDraw.length})`, '');
  if (m.perDraw.length) {
    L.push(
      "A uniform a site sets once per draw (one value per object: a shape's own position and rotation, its neighbours' lists) carries a different value in every draw, so one series over the program would sweep through every object's value. Each draw ordinal inside its program has its own measured series here, matched to the recorded draw whose value it comes nearest, so every object moves the way the site moved it. A draw the trace did not see there keeps the recorded value.",
      '',
    );
    L.push(...table(m.perDraw));
  } else L.push('No per-draw channel: a uniform set once per draw keeps the recorded value (the trace matched no draw of it).');
  L.push('');
  L.push(`## Live feedback (${m.feedback.length})`, '');
  if (m.feedback.length) {
    L.push(
      "A feedback loop runs forward on the kit's live render targets every frame, and its pointer uniforms follow the live pointer; with no pointer movement yet it keeps the recorded values (the scored picture).",
      '',
    );
    L.push(...table(m.feedback));
  } else
    L.push('No feedback loop read from the recording: no pass writes the image it reads, and no pair of framebuffers alternates between the recorded frames.');
  L.push('');
  L.push(`## Live inputs (${m.inputs.length})`, '');
  if (m.inputs.length) L.push(...table(m.inputs));
  else L.push('No measured input: the kit follows no pointer, scroll or viewport value.');
  L.push('');
  // Round 88 (Phase B): what the fixed clock cannot step, named with the design run's own timing
  L.push(`## Unmeasured: the site's CSS motion (${m.unmeasured.length})`, '');
  L.push(
    'A CSS transition or animation runs on the compositor, not on the page clock, so no step of the shared fixed clock produces it: it keeps running in real time on both sides while the score holds them at the same page time. The design run records each one with its timing, and each is named here rather than left to a footnote. The kit carries the same CSS (motion/keyframes.css), so a browser plays it; what is unmeasured is the *score*, not the CSS.',
    '',
  );
  L.push(`- ${unmeasuredLine(m.unmeasured)}`);
  if (m.unmeasured.length) {
    L.push('', '| kind | name | on | timing (from the design run) |', '|---|---|---|---|');
    for (const c of m.unmeasured) L.push(`| ${c.kind} | \`${esc(c.name)}\` | ${esc(c.target)} | ${esc(c.timing)} |`);
  } else L.push('', 'No CSS transition or animation was recorded: the clock had nothing it could not step.');
  L.push('');
  L.push(
    '---',
    '',
    'Source: `pipeline.json` of this run (frames, `ramps`, `matrixTape`, `feedback`, `clocks`, `inputs`, `tape`, `scroll`, `domBoxes`), read back after the kit was built.',
  );
  return `${L.join('\n')}\n`;
}
