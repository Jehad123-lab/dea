// report/inputs.md (P1 of the Playback plan): every input the rebuilt page will run on, and every uniform that moved while DEA
// watched — the ones that made it into the kit and the ones that did not, with the best correlation each reached.
//
// Why this file: a rebuild that ignores input looks right for exactly one frame. The kit's numbers alone (a list of uniforms
// that follow the pointer) say nothing about the uniforms that nearly followed it, or about the ones that moved and matched
// nothing at all, and those are exactly what a reader needs to see when a page still holds still after the rebuild.
//
// Two sources, labelled where they are used:
//   the input probe   the scripted pointer/scroll/resize sweep on the live site (full runs, and --quick with --input-probe):
//                     each uniform's value at every animation frame beside the input, and the best |r| any easing reached
//   the live trace    the uniform series the trace recorded while DEA watched the page (every run): r against the trace's own
//                     pointer, scroll, viewport and clock samples, which is coarser than the probe but is measured too

import type { UniformTrace } from '../debug/trace.ts';
import type { DomBoxMatch } from '../replay/domsync.ts';
import type { InputMap, ProbeReport } from '../replay/inputs.ts';
import type { ScrollProbe } from './scrollprobe.ts';

const pct = (r: number | null | undefined) => (r == null || !Number.isFinite(r) ? '–' : r.toFixed(3));
const esc = (s: string) => s.replace(/\|/g, '\\|');

/** one uniform that moved, from either source */
export interface MovedUniform {
  /** the recording's program id (the probe), or the trace's own program label */
  program: number | string;
  uniform: string;
  /** 0 for a float, the component index for a vector */
  component: number;
  span: number;
  /** the best |r| against any input, and which one */
  r: number | null;
  against: string | null;
  /** eased per frame (the k of the best fit) */
  k: number | null;
  /** what the kit does with it */
  used: 'pointer' | 'scroll' | 'viewport' | 'clock' | 'not used' | 'rejected';
  why?: string;
}

/** the trace's own series against its own environment samples: the coarser reading, used when no probe ran (or beside it) */
export function traceRows(trace: { uniforms: UniformTrace[] } | null | undefined): MovedUniform[] {
  if (!trace?.uniforms?.length) return [];
  const env = (trace as { env?: Array<[number, number, number, number, number, number]> }).env ?? [];
  const at = (ms: number): [number, number, number, number, number, number] | null => {
    if (!env.length) return null;
    let lo = 0;
    let hi = env.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if ((env[mid] as [number, number, number, number, number, number])[0] <= ms) lo = mid;
      else hi = mid;
    }
    return env[lo] as [number, number, number, number, number, number];
  };
  const EASES = [1, 0.5, 0.2, 0.05];
  const corr = (x: number[], y: number[]): number => {
    const n = Math.min(x.length, y.length);
    if (n < 4) return 0;
    let sx = 0;
    let sy = 0;
    for (let i = 0; i < n; i++) {
      sx += x[i] as number;
      sy += y[i] as number;
    }
    const mx = sx / n;
    const my = sy / n;
    let sxy = 0;
    let sxx = 0;
    let syy = 0;
    for (let i = 0; i < n; i++) {
      const dx = (x[i] as number) - mx;
      const dy = (y[i] as number) - my;
      sxy += dx * dy;
      sxx += dx * dx;
      syy += dy * dy;
    }
    return sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : 0;
  };
  const out: MovedUniform[] = [];
  for (const u of trace.uniforms) {
    const s = u.series ?? [];
    if (s.length < 4) continue;
    const vals = s.map((p) => p[1]);
    const span = Math.max(...vals) - Math.min(...vals);
    if (!(span > Math.max(1e-6, Math.abs(Math.max(...vals.map(Math.abs))) * 1e-5))) continue;
    const times = s.map((p) => p[0]);
    const samples = s.map((p) => at(p[0]));
    const t0 = times[0] as number;
    const signals: Array<{ name: string; raw: number[] }> = [
      { name: 'pointer x', raw: samples.map((e) => (e && e[2] >= 0 ? e[2] / (e[4] || 1) : Number.NaN)) },
      { name: 'pointer y', raw: samples.map((e) => (e && e[3] >= 0 ? e[3] / (e[5] || 1) : Number.NaN)) },
      { name: 'scroll', raw: samples.map((e) => (e ? e[1] : Number.NaN)) },
      { name: 'viewport', raw: samples.map((e) => (e ? e[4] * e[5] : Number.NaN)) },
      { name: 'time', raw: times.map((t) => t - t0) },
    ];
    let best: { r: number; name: string; k: number } | null = null;
    for (const sig of signals) {
      // a signal the trace never moved cannot explain anything (every pointer sample NaN, a scroll of 0 all along)
      if (sig.raw.every((v) => !Number.isFinite(v)) || Math.max(...sig.raw.filter(Number.isFinite)) - Math.min(...sig.raw.filter(Number.isFinite)) <= 0)
        continue;
      for (const k of EASES) {
        let e = sig.raw[0] as number;
        const eased = sig.raw.map((v) => {
          e += k * ((Number.isFinite(v) ? v : e) - e);
          return e;
        });
        const r = Math.abs(corr(eased, vals));
        if (!best || r > best.r + 0.002) best = { r, name: sig.name, k };
      }
    }
    out.push({
      program: u.program,
      uniform: u.name,
      component: 0,
      span: Math.round(span * 1000) / 1000,
      r: best ? Math.round(best.r * 1000) / 1000 : null,
      against: best?.name ?? null,
      k: best?.k ?? null,
      used: (u.driver as { kind?: string } | undefined)?.kind === 'clock' ? 'clock' : 'not used',
    });
  }
  return dedupe(out).sort((a, b) => (b.r ?? 0) - (a.r ?? 0));
}

/** the same uniform seen in several series is one row: program, uniform, how far it moved, and its best r */
function dedupe(rows: MovedUniform[]): MovedUniform[] {
  const seen = new Set<string>();
  const out: MovedUniform[] = [];
  for (const r of rows) {
    const k = `${r.program}|${r.uniform}|${r.span}|${r.r}|${r.against}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(r);
  }
  return out;
}

/** the probe's table as rows (already measured; this only joins it to what the kit does with each uniform) */
export function probeRows(probe: ProbeReport): MovedUniform[] {
  const usedOf = new Map<string, InputMap>();
  for (const m of probe.inputs) usedOf.set(`${m.program}|${m.uniform}|${m.component}`, m);
  return (probe.scanned ?? []).map((s) => {
    const m = usedOf.get(`${s.program}|${s.uniform}|${s.component}`);
    return {
      program: s.program,
      uniform: s.uniform,
      component: s.component,
      span: s.span,
      r: s.r,
      against: s.kind ? `${s.kind}${s.axis ? ` ${s.axis}` : ''}` : null,
      k: s.k ?? null,
      used: m
        ? m.kind === 'clock'
          ? 'clock'
          : m.kind === 'pointer' || m.kind === 'pointer-velocity'
            ? 'pointer'
            : m.kind === 'scroll'
              ? 'scroll'
              : 'viewport'
        : s.status === 'clock'
          ? 'clock'
          : s.status === 'rejected'
            ? 'rejected'
            : 'not used',
      ...(s.why ? { why: s.why } : {}),
    };
  });
}

export interface InputsReportInput {
  site: string;
  target: string;
  at: string;
  quick: boolean;
  /** the scripted sweep's reading, when it ran (a full run, or --quick with --input-probe) */
  probe: ProbeReport | null;
  /** every input the kit drives: measured on the site, read from a name, or the bus's (time, DOM boxes) */
  inputs: InputMap[];
  clocks: number;
  scroll: ScrollProbe | null;
  /** the scroll tape: the measured wheel px per px of the page, and how many stops it holds */
  tape: { ratio: number; stops: number } | null;
  /** the recorded DOM quads and the elements they were matched to */
  dom: { quads: number; matched: DomBoxMatch[]; missed: number } | null;
  /** the live trace, when it ran */
  trace: { uniforms: UniformTrace[]; durationMs?: number } | null;
  /** the kit's pane: native document scroll (default) or --virtual-scroll */
  virtualScroll: boolean;
}

/** The markdown of report/inputs.md. */
export function inputsMd(o: InputsReportInput): string {
  const L: string[] = [];
  L.push('# Live inputs');
  L.push('');
  L.push(`What the rebuilt page runs on, read from ${o.site}${o.quick ? ' (a --quick run)' : ''}: the pointer, the scroll, the`);
  L.push('clock, the viewport and the live DOM rectangles, and every uniform that moved while DEA watched. Written by DEA; each');
  L.push("number says where it came from — **measured** on the site, **read** from a uniform name, or **glue** (DEA's own wiring).");
  L.push('');
  L.push(`- target: \`${o.target}\` · ${o.at}`);
  L.push(`- scroll pane: ${o.virtualScroll ? 'virtual (--virtual-scroll): the content moves, the window does not' : 'native document scroll (the default)'}`);
  L.push(`- all five inputs are read in one place, \`runtime/bus.ts\`, which every kit ships byte for byte (three, react, next)`);
  L.push('');

  // ---- what the kit drives ------------------------------------------------------------------------------------------------
  L.push('## Inputs the kit drives');
  L.push('');
  const kinds: Array<[string, string]> = [
    ['pointer', 'the pointer across the viewport, 0..1 from the left and the top'],
    ['scroll', 'the page scroll in px, and the same in wheel px (× the measured ratio) for the recorded scroll tape'],
    ['clock', 'the bus clock, ms since the page started'],
    ['viewport', 'innerWidth and innerHeight in CSS px'],
    ['dom', 'the live rectangle of each element a WebGL quad is placed from (getBoundingClientRect)'],
  ];
  L.push('| input | uniforms | source | evidence |');
  L.push('|---|---|---|---|');
  for (const [kind, what] of kinds) {
    if (kind === 'clock') {
      L.push(
        `| time | ${o.clocks} clock uniform${o.clocks === 1 ? '' : 's'} | **measured** | \`performance.now()\` through the bus: a uniform whose value grew between the recorded frames |`,
      );
      continue;
    }
    if (kind === 'dom') {
      const n = o.dom?.matched.length ?? 0;
      L.push(
        `| DOM boxes | u_domXY / u_domWH on ${n} quad${n === 1 ? '' : 's'} | **measured** | ${n ? 'each recorded rectangle matched an element at the recorded moment (see below)' : 'no quad was matched to an element: the kit keeps the recorded rectangles'} |`,
      );
      continue;
    }
    const ms = o.inputs.filter((m) => (m.kind === kind || (kind === 'pointer' && m.kind === 'pointer-velocity')) && m.source === 'measured');
    const named = o.inputs.filter((m) => (m.kind === kind || (kind === 'pointer' && m.kind === 'pointer-velocity')) && m.source === 'name');
    const names = [...new Set(ms.map((m) => m.uniform))];
    const names2 = [...new Set(named.map((m) => m.uniform))];
    const src = ms.length ? `**measured**${names2.length ? ` + ${named.length} read from the name` : ''}` : named.length ? '**read** from the name' : '–';
    const unis = [...names.map((n) => `\`${n}\``), ...names2.map((n) => `≈\`${n}\``)].slice(0, 8).join(', ') || '–';
    const ev =
      ms.length > 0
        ? `${ms.length} uniform component${ms.length === 1 ? '' : 's'} followed it at |r| ≥ 0.9${ms.some((m) => m.k! < 1) ? ', eased per frame' : ''}`
        : named.length
          ? 'the probe did not move it: its name says what it is (Inferred)'
          : what;
    L.push(`| ${kind} | ${unis} | ${src} | ${ev} |`);
  }
  L.push('');
  L.push(
    `_≈ marks an input read from a uniform's name (Inferred); unmarked rows were measured. ${o.inputs.length ? `${o.inputs.length} input component${o.inputs.length === 1 ? '' : 's'} in all.` : 'The kit drives no measured uniform.'}_`,
  );
  L.push('');

  // ---- scroll ------------------------------------------------------------------------------------------------------------
  L.push('## Scroll');
  L.push('');
  if (o.tape) {
    L.push(
      `- **measured**: the scroll tape holds ${o.tape.stops} stop${o.tape.stops === 1 ? '' : 's'}, keyed by wheel px at ${o.tape.ratio} wheel px per px of the page's own scroll (1 = the page's own px).`,
    );
    L.push(
      '- the live scroll (page px × that ratio) picks the nearest stop, and blends towards the next when the stops line up; it is not clamped to the range the probe saw, so scrolling past the recorded extent still moves the page.',
    );
  } else {
    L.push(
      '- no scroll tape was recorded for this run: the scroll uniforms follow the fitted line, and the scene does not change with the scroll stop by stop.',
    );
  }
  if (o.scroll) {
    L.push(
      `- **measured**: the probe read \`${o.scroll.mechanism}\`${o.scroll.wheelRatio != null ? `, ${o.scroll.wheelRatio} px of page per px of wheel` : ''}${o.scroll.documentHeight ? `, a ${o.scroll.documentHeight} px page` : ''} — ${esc(o.scroll.evidence[o.scroll.evidence.length - 1] ?? '')}`,
    );
  }
  L.push(
    `- the kit's pane: ${o.virtualScroll ? 'virtual (opt-in)' : 'native (default)'} — ${o.virtualScroll ? 'a wheel step, a touch drag and the keys move the content' : "the document scrolls itself, so the keyboard, anchors, find-in-page and the browser's momentum all work"}.`,
  );
  L.push('');

  // ---- DOM boxes ---------------------------------------------------------------------------------------------------------
  L.push('## DOM boxes (Ufx)');
  L.push('');
  if (!o.dom?.quads) {
    L.push('No quad in this recording is placed from a DOM rectangle (`u_domXY` / `u_domWH`, `u_ufxRect`), so there is no DOM twin to follow.');
  } else {
    L.push(
      `**measured**: ${o.dom.quads} recorded rectangle${o.dom.quads === 1 ? '' : 's'}, ${o.dom.matched.length} matched to an element on the page at the recorded moment${o.dom.missed ? `, ${o.dom.missed} with no element (the recorded rectangle is kept)` : ''}.`,
    );
    L.push('');
    if (o.dom.matched.length) {
      L.push('| element | selector | recorded rectangle (left, top, w × h) | IoU | runtime |');
      L.push('|---|---|---|---|---|');
      for (const m of o.dom.matched.slice(0, 24)) {
        L.push(
          `| \`${m.tag}${m.id ? `#${m.id}` : ''}${m.classes.length ? `.${m.classes[0]}` : ''}\` | \`${esc(m.selector)}\` | ${m.rect.map((n) => Math.round(n)).join(', ')} | ${m.iou.toFixed(2)} | live: \`getBoundingClientRect()\` through the bus, on scroll and on resize |`,
        );
      }
      L.push('');
      L.push("IoU is intersection over union of the recorded rectangle and the element's own at the recorded moment; 1 is the same box.");
    }
  }
  L.push('');

  // ---- every uniform that moved ------------------------------------------------------------------------------------------
  L.push('## Every uniform that moved');
  L.push('');
  if (o.probe) {
    const rows = probeRows(o.probe);
    L.push(`**measured**: the input probe moved the pointer, scrolled and resized the page for ${o.probe.frames} animation frames`);
    L.push(
      `(pointer ${o.probe.exercised.pointer ? '✔' : '✖ not exercised'}, scroll ${o.probe.exercised.scroll ? '✔' : '✖ not exercised'}, resize ${o.probe.exercised.resize ? '✔' : '✖ not exercised'}).`,
    );
    // Round 83: how the probe got its frames and who sent the pointer, so a slow page's numbers can be judged
    const run = o.probe.run;
    if (run && (run.frameMs || run.sweepVp || run.pointerSource === 'browser'))
      L.push(
        '',
        `- the page drew in **${run.frameMs ? `${run.frameMs} ms` : '?'} a frame** at ${run.vp ? `${run.vp.w}x${run.vp.h}` : 'its own window'}${run.sweepVp ? `, so the pointer swept in a ${run.sweepVp.w}x${run.sweepVp.h} window (a pointer position is a share of the window, so the fit is the same one)` : ''}${run.pointerSource === 'browser' ? "; the page ignored the probe's own events, so the sweep was sent again with the browser's real pointer" : '; the sweep was sent from inside the page, one step per animation frame'}.`,
      );
    // Round 82: a probe that stopped early did not check its own fits out of sample, so nothing it fitted is wired; say where it
    // stopped and what that costs, rather than leaving a table of high |r| values that the kit does not use
    const reached = o.probe.reached ?? [];
    // Round 83: the pointer sweep no longer resizes the window (the viewport inputs come from their names), so the phases a
    // complete probe reaches are these five
    const missing = ['rest', 'sweep1', 'control', 'sweep2', 'scroll'].filter((n) => !reached.includes(n));
    if (reached.length && missing.length)
      L.push(
        `**stopped early**: the probe reached ${reached.join(' → ')} only, so ${missing.join(', ')} never ran. A fit it could not check out of sample is not a measurement, so no uniform is wired to the pointer or the scroll from this probe — the kit keeps the recorded values. A run with more frames (a real graphics card, or a longer probe budget) completes it.`,
      );
    L.push('Every uniform that moved is listed, including the ones under the |r| ≥ 0.9 bar, with the best |r| any easing reached.');
    L.push('');
    L.push('| program | uniform | component | moved by | best \\|r\\| | against | easing | in the kit |');
    L.push('|---|---|---|---|---|---|---|---|');
    for (const r of dedupe(rows)
      .sort((a, b) => (b.r ?? 0) - (a.r ?? 0))
      .slice(0, 200)) {
      L.push(
        `| ${r.program} | \`${esc(r.uniform)}\` | ${r.component} | ${r.span} | ${pct(r.r)} | ${r.against ?? '–'} | ${r.k ?? '–'} | ${r.used === 'not used' ? `no${r.why ? ` (${esc(r.why)})` : ''}` : r.used === 'rejected' ? `no — ${esc(r.why ?? 'rejected')}` : `**${r.used}**`} |`,
      );
    }
    if (!rows.length) L.push('| – | – | – | – | – | – | – | no uniform moved during the probe |');
  } else {
    const rows = traceRows(o.trace);
    L.push('**measured, coarser**: the input probe did not run in this run (a --quick run without `--input-probe`; a full run always');
    L.push("takes it). The table is the live trace's own series, correlated with the pointer, scroll, viewport and clock samples it");
    L.push('recorded beside them. The best |r| is there for every uniform that moved, including those under 0.9.');
    L.push('');
    if (rows.length) {
      L.push('| program | uniform | moved by | best \\|r\\| | against | easing | in the kit |');
      L.push('|---|---|---|---|---|---|---|');
      for (const r of dedupe(rows).slice(0, 200)) {
        // the trace's program label is not the recording's program id, so a uniform is joined by its name
        const used = r.used === 'clock' ? 'clock' : o.inputs.some((m) => m.uniform === r.uniform) ? '**yes**' : 'no';
        L.push(`| ${r.program} | \`${esc(r.uniform)}\` | ${r.span} | ${pct(r.r)} | ${r.against ?? '–'} | ${r.k ?? '–'} | ${used} |`);
      }
    } else {
      L.push('The trace moved no uniform either: nothing on this page changed while DEA watched it.');
    }
  }
  L.push('');

  // ---- how the kit reads them ---------------------------------------------------------------------------------------------
  L.push('## How the kit reads them');
  L.push('');
  L.push(
    '- `runtime/bus.ts` is the one place: `getBus().read()` returns `{ ms, time, dt, frame, pointer, scroll, viewport, dom }`, `getBus().subscribe(fn)` runs `fn` once a frame, and `getBus().box(key, selector)` registers a live DOM rectangle.',
  );
  L.push(
    "- `components/ScrollPane.tsx` publishes the scroll (a native page needs nothing: the bus reads `window.scrollY`), `components/MotionSection.tsx` reads it for its keyframes, `components/UfxOverlay.tsx` draws each quad on its element's live rectangle.",
  );
  L.push(
    "- `rebuild/rebuild.js` (the editable rebuild) reads the same bus through `window.__deaBus`: the pointer, the scroll, the viewport and the clock, and writes `u_domXY` / `u_domWH` from each element's rectangle every frame it draws.",
  );
  L.push('');
  return L.join('\n');
}
