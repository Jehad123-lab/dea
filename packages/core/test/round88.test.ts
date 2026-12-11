import { describe, expect, it } from 'vitest';
import { type ProgramSource, shaderModule } from '../src/extract/generate.ts';
import { extractGaps } from '../src/extract/index.ts';
import { siteScrollMechanism } from '../src/extract/scrollprobe.ts';
import { motionChannels, renderMotionChannelsMd } from '../src/replay/channels.ts';
import { animationEasing, cssMotionChannels, keyframeStops, unmeasuredLine } from '../src/replay/clock.ts';
import type { GridModeSummary } from '../src/replay/grid.ts';
import { modePlan, scrollDriveText } from '../src/replay/inputscript.ts';
import { type ModeScore, type MotionModesReport, modeScores, motionModesLine, renderMotionModesMd, scrollVerdict } from '../src/replay/modes.ts';
import type { PipelineDoc } from '../src/replay/rebuild.ts';

// Round 88 (Phase B of the v5 handover): the honesty gaps.
//   1. A uniform nothing measured is a gap in the report, not a driver and a value guessed from its name. The old path is
//      still there behind --guess-drivers, unchanged.
//   2. The site's CSS transitions and animations — which the shared fixed clock cannot step — are recorded with their timing
//      and named one by one as unmeasured, instead of a footnote over the whole score.
//   3. The scroll mode is scored only when both sides were given the same scroll: a virtual scroll on one side only is shown,
//      named, and not scored.

const vert =
  '#version 300 es\nprecision highp float;\nin vec3 position;\nin vec2 uv;\nout vec2 vUv;\nvoid main(){ vUv = uv; gl_Position = vec4(position, 1.0); }';
const frag =
  '#version 300 es\nprecision highp float;\nuniform float uTime;\nuniform vec2 uResolution;\nuniform vec3 uColor;\nin vec2 vUv;\nout vec4 outColor;\nvoid main(){ outColor = vec4(uColor * uTime / uResolution.x, 1.0); }';
const prog: ProgramSource = { id: 'p1', name: 'ShaderMaterial with uTime, uResolution', shaders: [vert, frag], samplers: [] };

const gapsOf = (code: string): string[] => {
  const m = /export const gaps = (\[[\s\S]*?\]);/.exec(code);
  return m ? (JSON.parse(m[1]) as string[]) : [];
};

describe('Round 88: a uniform nothing measured is a gap, not a guess', () => {
  it('writes the GL default, no driver, and names the uniform in the module gaps', () => {
    const m = shaderModule(prog, { last: {}, textureDir: '/textures', ownAssets: false, textureName: (f) => f });
    // the old guess: no 'not seen: a guess' value, and no driver read off the name
    expect(m.code).not.toContain('not seen: a guess');
    expect(m.code).not.toContain('guessed from the name');
    expect(m.code).toContain('uTime: { value: 0 }, // float: not measured');
    expect(m.code).toContain('uResolution: { value: new THREE.Vector2(0, 0) }, // vec2: not measured');
    for (const u of m.uniforms) expect(u.driver).toBeUndefined();
    expect(gapsOf(m.code)).toEqual(['uTime (float)', 'uResolution (vec2)', 'uColor (vec3)']);
    expect(m.gaps).toEqual(gapsOf(m.code));
    expect(m.code).toContain('Not measured: 3 uniform(s) the trace never saw');
  });

  it('keeps the name-based guess, unchanged, behind guess (--guess-drivers)', () => {
    const m = shaderModule(prog, { last: {}, textureDir: '/textures', ownAssets: false, textureName: (f) => f, guess: true });
    expect(m.code).toContain('uTime: { value: 0 }, // float: not seen: a guess');
    expect(m.code).toContain('uResolution: { value: new THREE.Vector2(innerWidth, innerHeight) }, // vec2: set on resize');
    expect(m.code).toContain('uTime: {"kind":"clock","perSecond":1,"r2":0}, // ≈ guessed from the name');
    expect(m.gaps).toEqual([]);
    expect(gapsOf(m.code)).toEqual([]);
    expect(m.code).toContain('Inferred: uniform starting values marked "guess"');
  });

  it('a value the trace measured is never a gap, and a trace driver still wins', () => {
    const m = shaderModule(prog, {
      last: {},
      textureDir: '/textures',
      ownAssets: false,
      textureName: (f) => f,
      observed: { uTime: { value: [4.5], driver: { kind: 'clock', perSecond: 1, r2: 0.99 } } },
    });
    expect(m.code).toContain('uTime: { value: 4.5 }, // float: ✔ last value seen on the site (live trace)');
    expect(m.code).toContain('uTime: {"kind":"clock","perSecond":1,"r2":0.99}, // ≈ inferred from the live trace');
    expect(m.gaps).not.toContain('uTime (float)');
    expect(m.gaps).toHaveLength(2);
  });

  it('reports the gap in the run, with the flag that would bring the guesses back', () => {
    const m = shaderModule(prog, { last: {}, textureDir: '/textures', ownAssets: false, textureName: (f) => f });
    const base = {
      url: 'https://x.test',
      diff: null,
      build: null,
      hasMotion: true,
      trace: { uniforms: [], durationMs: 1000 } as never,
      passes: 1,
      referenceLoader: false,
      replay: null,
      replayError: null,
    };
    const gaps = extractGaps({ ...base, mods: [m] });
    const g = gaps.find((x) => x.topic.includes('nothing measured'));
    expect(g?.topic).toBe('3 uniform(s) nothing measured');
    expect(g?.known.join(' ')).toContain('shaders/TimeResolutionShader.js: uTime (float)');
    expect(g?.next.map((n) => n.command)).toContain('dea extract https://x.test --guess-drivers');
    // with the flag, the same module is the old one: a guessed-value gap instead
    const guessed = shaderModule(prog, { last: {}, textureDir: '/textures', ownAssets: false, textureName: (f) => f, guess: true });
    const topics = extractGaps({ ...base, mods: [guessed] }).map((x) => x.topic);
    expect(topics).toContain('2 uniform starting value(s) are guesses');
    expect(topics.join(' ')).not.toContain('nothing measured');
  });
});

/** the design run's CSS reading, as motion/index.ts records it */
const css = {
  animations: [
    {
      type: 'CSSAnimation',
      name: 'fadeIn',
      target: 'h1.hero-title',
      duration: 1200,
      delay: 200,
      easing: 'ease-out',
      iterations: 3,
      playState: 'running',
      timeline: 'DocumentTimeline',
    },
    { type: 'CSSTransition', name: 'opacity', target: 'a.cta', duration: 'auto', easing: 'ease', iterations: 1, playState: 'running' },
  ],
  transitions: [{ property: 'opacity', duration: '0.3s', easing: 'ease', delay: '0s', count: 12, example: '.btn' }],
  keyframes: [{ name: 'spin', css: '@keyframes spin { 0% { transform: rotate(0deg); } 50% { opacity: 0.5; } 100% { transform: rotate(360deg); } }' }],
};

describe('Round 88: the site’s CSS motion is named, not stepped', () => {
  it('reads each channel with the timing the design run measured', () => {
    const channels = cssMotionChannels(css);
    expect(channels.map((c) => c.kind)).toEqual(['animation', 'animation', 'transition', 'keyframes']);
    expect(channels[0]).toMatchObject({ name: 'fadeIn', target: 'h1.hero-title' });
    expect(channels[0].timing).toContain('1200 ms');
    expect(channels[0].timing).toContain('200 ms delay');
    expect(channels[0].timing).toContain('3×');
    expect(channels[2]).toMatchObject({ kind: 'transition', name: 'opacity', target: '.btn' });
    expect(channels[2].timing).toContain('0.3s');
    expect(channels[2].timing).toContain('12 element(s)');
    expect(channels[3].timing).toContain('3 stop(s)');
    expect(channels.every((c) => c.why.includes('compositor'))).toBe(true);
  });

  it('counts a keyframe rule’s own stops, and says so when it has none', () => {
    expect(keyframeStops('@keyframes spin { 0% { opacity: 0; } 100% { opacity: 1; } }')).toBe(2);
    expect(keyframeStops('@keyframes a { from { opacity: 0 } to { opacity: 1 } }')).toBe(2);
    expect(keyframeStops('@keyframes b { }')).toBe(0);
  });

  it('reads a CSS animation’s real easing off its keyframes, where the browser keeps it', () => {
    // Chromium answers the effect's easing as 'linear' for a CSS animation and puts the page's ease on each keyframe
    expect(animationEasing({ easing: 'ease-out' })).toBe('ease-out');
    expect(animationEasing({ easing: 'linear', keyframes: [{ easing: 'ease-out' }, { easing: 'ease-out' }] })).toBe('ease-out');
    expect(animationEasing({ easing: 'linear', keyframes: [{ easing: 'ease-in' }, { easing: 'ease' }] })).toBe('ease-in / ease per keyframe');
    expect(animationEasing({ easing: 'linear', keyframes: [{ opacity: 0 }, { opacity: 1 }] })).toBe('linear');
    expect(animationEasing({})).toBeNull();
    const [anim] = cssMotionChannels({ animations: [{ name: 'fadeIn', target: 'h1', duration: 1200, easing: 'linear', keyframes: [{ easing: 'ease-out' }] }] });
    expect(anim.timing).toBe('1200 ms, ease-out');
  });

  it('prints one line per report, never an empty claim', () => {
    expect(unmeasuredLine(cssMotionChannels(css))).toBe(
      'unmeasured: 4 CSS channel(s) the fixed clock does not step (2 animations, 1 transition, 1 keyframes) — named one by one in report/motion.md and motion-modes.md, and not counted in the score',
    );
    expect(unmeasuredLine([])).toContain('the clock had nothing it could not step');
  });

  it('names them in report/motion.md, beside the channels the kit moves', () => {
    const p = { frames: [], materials: [] } as unknown as PipelineDoc;
    const m = motionChannels(p, { site: 'https://x.test', css });
    expect(m.unmeasured).toHaveLength(4);
    const md = renderMotionChannelsMd(m);
    expect(md).toContain("## Unmeasured: the site's CSS motion (4)");
    expect(md).toContain('| animation | `fadeIn` | h1.hero-title | 1200 ms, 200 ms delay, ease-out, 3×, running |');
    expect(md).toContain('| transition | `opacity` | .btn | 0.3s, ease, 12 element(s) |');
    expect(md).toContain('| keyframes | `spin` |');
    expect(md).toContain('4 CSS channel(s) the clock cannot step');
    // a site with no CSS motion says that, instead of leaving the section out
    expect(renderMotionChannelsMd(motionChannels(p, { site: 'https://x.test', css: null }))).toContain('No CSS transition or animation was recorded');
  });
});

const grid = (over: Partial<GridModeSummary> = {}): GridModeSummary => ({
  frames: 10,
  size: { width: 1440, height: 900 },
  cellSsim: 0.9,
  meanSsim: 0.9,
  minSsim: 0.7,
  worstFrame: 8,
  worstCell: { cx: 15, cy: 15 },
  siteMotion: 3,
  kitMotion: 2.4,
  motionRatio: 0.8,
  held: 4,
  moved: 100,
  heldRatio: 0.04,
  heldFrames: 0,
  stillFrames: 1,
  resized: 0,
  comparable: 9,
  incomparable: 1,
  blank: 0,
  engine: { wasmBytes: 1080, from: 'file' },
  ...over,
});

const modeScore = (mode: 'idle' | 'scroll', over: Partial<ModeScore> = {}): ModeScore => ({
  mode,
  plan: modePlan(mode, {}),
  inputs: { pointer: 0, wheel: mode === 'scroll' ? 8 : 0, resize: 0 },
  frames: 10,
  clock: null,
  grid: grid(mode === 'scroll' ? { siteMotion: 9, kitMotion: 0.1, motionRatio: 0.01, held: 180 } : {}),
  perFrame: [{ frame: 1, mean: 0.9, min: 0.7, held: 0, moved: 0, comparable: true }],
  notes: [],
  ms: 1000,
  ...over,
});

const report = (modes: ModeScore[], over: Partial<MotionModesReport> = {}): MotionModesReport => ({
  site: 'https://lusion.co',
  kit: 'rebuild',
  grid: 16,
  clock: { stepMs: 250, ticksPerShot: 4, shots: 10, modes: modes.length },
  siteClock: null,
  kitClock: null,
  modes,
  console: { site: [], kit: [] },
  notes: [],
  ms: 20_000,
  ...over,
});

describe('Round 88: the scroll mode is scored only when both sides got the same scroll', () => {
  it('a virtual site and a natively scrolling kit is not a comparison', () => {
    const v = scrollVerdict({
      mechanism: 'wheel',
      wheelRatio: 1,
      kitVirtual: false,
      site: { max: 0, scrollY: 0, motion: 8.4 },
      kit: { max: 0, scrollY: 0, motion: 0.2 },
    });
    expect(v.comparable).toBe(false);
    expect(v.reason).toContain("the site's content moves on the wheel while its window stays put (virtual scroll, 1 px of page per px of wheel)");
    expect(v.reason).toContain("the kit's page scrolls natively");
    expect(v.reason).toContain('--virtual-scroll');
  });

  it('a virtual site and a kit whose pane answers the wheel is a comparison', () => {
    const v = scrollVerdict({
      mechanism: 'wheel',
      wheelRatio: 1,
      kitVirtual: true,
      site: { max: 0, scrollY: 0, motion: 8.4 },
      kit: { max: 0, scrollY: 0, motion: 7.9 },
    });
    expect(v.comparable).toBe(true);
    expect(v.reason).toContain('both sides answer the wheel');
    expect(v.reason).toContain("the kit's pane moved 8 px a frame");
  });

  it('a native scroll on the site is a comparison, and a site that answered nothing is not', () => {
    expect(
      scrollVerdict({
        mechanism: 'native',
        wheelRatio: 1,
        kitVirtual: false,
        site: { max: 2700, scrollY: 1280, motion: 5 },
        kit: { max: 2700, scrollY: 1280, motion: 5 },
      }),
    ).toMatchObject({ comparable: true });
    // a "native" read with no room to scroll in this mode, and nothing moving, is nothing to compare — said, not scored
    const noRoom = scrollVerdict({
      mechanism: 'native',
      wheelRatio: null,
      kitVirtual: false,
      site: { max: 0, scrollY: 0, motion: 0 },
      kit: { max: 0, scrollY: 0, motion: 0 },
    });
    expect(noRoom.comparable).toBe(false);
    expect(noRoom.reason).toContain('nothing to compare');
    const silent = scrollVerdict({
      mechanism: 'unknown',
      wheelRatio: null,
      kitVirtual: false,
      site: { max: 0, scrollY: 0, motion: 0 },
      kit: { max: 0, scrollY: 0, motion: 0 },
    });
    expect(silent.comparable).toBe(false);
    expect(silent.reason).toContain('neither the window nor an element answered');
  });

  it('without a probe, what the run measured decides it', () => {
    // the site's window could not move but its picture did: a virtual scroll, whatever the probe would have said
    const virtual = scrollVerdict({
      mechanism: null,
      wheelRatio: null,
      kitVirtual: false,
      site: { max: 0, scrollY: 0, motion: 6 },
      kit: { max: 0, scrollY: 0, motion: 0 },
    });
    expect(virtual.comparable).toBe(false);
    expect(virtual.reason).toContain('a virtual scroll');
    // nothing scrolled and nothing moved: there was nothing to compare
    const nothing = scrollVerdict({
      mechanism: null,
      wheelRatio: null,
      kitVirtual: false,
      site: { max: 0, scrollY: 0, motion: 0 },
      kit: { max: 0, scrollY: 0, motion: 0 },
    });
    expect(nothing.comparable).toBe(false);
    expect(nothing.reason).toContain('nothing to compare');
    // the site's window scrolls: a comparison, with its room and travel named
    const native = scrollVerdict({
      mechanism: null,
      wheelRatio: null,
      kitVirtual: false,
      site: { max: 3100, scrollY: 1280, motion: 4 },
      kit: { max: 3100, scrollY: 1280, motion: 4 },
    });
    expect(native.comparable).toBe(true);
    expect(native.reason).toContain('3100 px');
  });

  it('keeps a not-comparable mode out of the score, the scoreboard and the line', () => {
    const r = report([
      modeScore('idle'),
      modeScore('scroll', {
        scored: false,
        notComparable: 'the site’s content moves on the wheel while its window stays put (virtual scroll); the kit’s page scrolls natively',
      }),
    ]);
    expect(Object.keys(modeScores(r))).toEqual(['idle']);
    const line = motionModesLine(r);
    expect(line).toContain('idle SSIM 90.0%');
    expect(line).toContain('scroll not comparable (not scored)');
    expect(line).not.toContain('scroll SSIM');
    const md = renderMotionModesMd(r);
    expect(md).toContain('| scroll | 10 | not comparable | — |');
    expect(md).toContain('**not comparable, not scored**');
    expect(md).toContain('the site’s content moves on the wheel');
    // the frames are still there to look at, marked for what they are
    expect(md).toContain('| 1 | 90.0% | 70.0% | 0 | 0 | comparable |');
    // a scored mode keeps its row as before
    expect(renderMotionModesMd(report([modeScore('idle')]))).toContain('| idle | 10 | 90.0% |');
  });

  it('takes the scroll mechanism from the probe when it ran, else from the whole-page read, never from a guess', () => {
    expect(siteScrollMechanism({ mechanism: 'wheel', wheelRatio: 0.98 } as never, { mechanism: 'native', wheelRatio: 1 })).toEqual({
      mechanism: 'wheel',
      wheelRatio: 0.98,
    });
    expect(siteScrollMechanism(null, { mechanism: 'wheel', wheelRatio: 1.2 })).toEqual({ mechanism: 'wheel', wheelRatio: 1.2 });
    expect(siteScrollMechanism(undefined, null)).toEqual({ mechanism: null, wheelRatio: null });
  });

  it('says in the script what one wheel step reaches on each side', () => {
    const plan = modePlan('scroll', { scroll: { mechanism: 'wheel', wheelRatio: 1, kitVirtual: false } });
    expect(plan.what).toContain('the site’s own wheel handling — a virtual scroll, 1 px of page per px of wheel (measured)');
    expect(plan.what).toContain('the kit’s page scrolls natively');
    expect(scrollDriveText({ mechanism: 'wheel', wheelRatio: 1, kitVirtual: true })).toContain('the kit’s pane, which moves its content on the wheel too');
    expect(scrollDriveText({ mechanism: 'native', wheelRatio: 1, kitVirtual: false })).toContain('a native document scroll');
    expect(scrollDriveText(undefined)).toContain('the page’s own wheel handling');
    // the steps themselves are the same script either way: the wheel is the one input every mechanism answers
    expect(modePlan('scroll', { scroll: { mechanism: 'wheel', wheelRatio: 1, kitVirtual: true } }).shots).toBe(10);
  });
});
