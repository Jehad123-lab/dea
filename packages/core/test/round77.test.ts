import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { projectFiles } from '../src/extract/generate.ts';
import { inputsMd } from '../src/extract/inputsreport.ts';
import { nextjsFiles } from '../src/extract/nextjs.ts';
import { BUS_SOURCE } from '../src/kit/bus.source.ts';
import { createBus, elementForRect } from '../src/kit/bus.ts';
import { attachDomBoxes, DOM_BOX_MATCH, domQuadsFromCapture, domSyncLine, keepDomMatches, type RawDomMatch } from '../src/replay/domsync.ts';
import { fitInputs, type ProbeData } from '../src/replay/inputs.ts';
import type { PipelineDoc } from '../src/replay/rebuild.ts';
import { REBUILD_RUNNER } from '../src/replay/runner.ts';

// P1 of the Playback plan: one input bus for every kit (time, pointer, scroll, viewport, live DOM boxes), the runner and the
// sections reading it instead of their own listeners, a native page scroll with --virtual-scroll behind a flag, the element each
// recorded DOM rectangle was matched to read live through the bus, and report/inputs.md.

// ---- a browser small enough to reason about ------------------------------------------------------------------------------
type R = { left: number; top: number; width: number; height: number };

class FakeElement {
  tagName: string;
  id = '';
  classList: string[];
  rect: R;
  constructor(tag: string, rect: R, opts: { id?: string; classes?: string[] } = {}) {
    this.tagName = tag.toUpperCase();
    this.rect = rect;
    this.id = opts.id ?? '';
    this.classList = opts.classes ?? [];
  }
  getBoundingClientRect() {
    return this.rect;
  }
}

/** a window + document with the handful of events the bus listens to, and a rAF the test ticks by hand */
function fakePage() {
  const listeners = new Map<string, Set<(e: unknown) => void>>();
  const frames: Array<(t: number) => void> = [];
  let now = 1000;
  const win = {
    scrollY: 0,
    innerWidth: 1200,
    innerHeight: 800,
    devicePixelRatio: 2,
    performance: { now: () => now },
    addEventListener(type: string, fn: (e: unknown) => void) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)?.add(fn);
    },
    removeEventListener(type: string, fn: (e: unknown) => void) {
      listeners.get(type)?.delete(fn);
    },
    requestAnimationFrame(cb: (t: number) => void) {
      frames.push(cb);
      return frames.length;
    },
    cancelAnimationFrame() {
      frames.length = 0;
    },
  };
  const els = new Map<string, FakeElement>();
  const doc = {
    documentElement: { scrollHeight: 4000 },
    body: { scrollHeight: 4000 },
    querySelector(sel: string) {
      return els.get(sel) ?? null;
    },
  };
  return {
    win,
    doc,
    els,
    fire(type: string, e: unknown) {
      for (const fn of listeners.get(type) ?? []) fn(e);
    },
    /** advance the clock and run the frame the bus booked (once) */
    tick(dt = 16) {
      now += dt;
      const cb = frames.shift();
      if (cb) cb(now);
      return now;
    },
    setNow(ms: number) {
      now = ms;
    },
    listening: (type: string) => listeners.get(type)?.size ?? 0,
  };
}

describe('P1: the input bus is one place for time, pointer, scroll, viewport and DOM boxes', () => {
  it('reads the pointer across the viewport as 0..1, with its velocity', () => {
    const p = fakePage();
    const bus = createBus(p.win as never, p.doc as never);
    bus.read();
    p.fire('pointermove', { clientX: 600, clientY: 400 });
    const s = bus.read();
    expect(s.pointer.x).toBeCloseTo(0.5, 6);
    expect(s.pointer.y).toBeCloseTo(0.5, 6);
    expect(s.pointer.inside).toBe(true);
    p.fire('pointermove', { clientX: 900, clientY: 200 });
    const s2 = bus.read();
    expect(s2.pointer.x).toBeCloseTo(0.75, 6);
    expect(s2.pointer.vx).toBeCloseTo(0.25, 6);
    expect(s2.pointer.px).toBeCloseTo(0.5, 6);
  });

  it('reads a native page scroll from the window, with the page height as its limit', () => {
    const p = fakePage();
    const bus = createBus(p.win as never, p.doc as never);
    bus.read();
    p.win.scrollY = 600;
    p.fire('scroll', {});
    const s = bus.read();
    expect(s.scroll.source).toBe('native');
    expect(s.scroll.y).toBe(600);
    expect(s.scroll.max).toBe(3200);
    expect(s.scroll.progress).toBeCloseTo(600 / 3200, 6);
  });

  it('takes a virtual page scroll from the pane, and converts it to the tape’s wheel px with the measured ratio', () => {
    const p = fakePage();
    const bus = createBus(p.win as never, p.doc as never);
    bus.read();
    bus.setRatio(4.7);
    bus.setScroll(470, 2000);
    const s = bus.read();
    expect(s.scroll.source).toBe('virtual');
    expect(s.scroll.y).toBe(470);
    expect(s.scroll.max).toBe(2000);
    expect(s.scroll.wheel).toBeCloseTo(470 * 4.7, 6);
  });

  it('measures a registered DOM box on scroll and on resize, not once for ever', () => {
    const p = fakePage();
    p.els.set('.hero', new FakeElement('h1', { left: 40, top: 120, width: 600, height: 200 }));
    const bus = createBus(p.win as never, p.doc as never);
    const off = bus.box('hero', '.hero');
    expect(bus.read().dom.hero).toEqual({ x: 40, y: 120, w: 600, h: 200, live: true });
    // the element moves up the screen with the scroll: the bus measures it again after the scroll event
    p.win.scrollY = 100;
    (p.els.get('.hero') as FakeElement).rect = { left: 40, top: 20, width: 600, height: 200 };
    p.fire('scroll', {});
    expect(bus.read().dom.hero?.y).toBe(20);
    // and a resize
    p.win.innerWidth = 600;
    (p.els.get('.hero') as FakeElement).rect = { left: 10, top: 20, width: 300, height: 100 };
    p.fire('resize', {});
    expect(bus.read().dom.hero).toEqual({ x: 10, y: 20, w: 300, h: 100, live: true });
    // an element that went away keeps the last rectangle it had, and says it is not live
    p.els.delete('.hero');
    p.fire('scroll', {});
    expect(bus.read().dom.hero).toEqual({ x: 10, y: 20, w: 300, h: 100, live: true });
    off();
    expect(bus.read().dom.hero).toBeUndefined();
  });

  it('runs its listeners once per animation frame, and stops the loop when the last one leaves', () => {
    const p = fakePage();
    const bus = createBus(p.win as never, p.doc as never);
    const seen: number[] = [];
    const off = bus.subscribe((s) => seen.push(s.frame));
    expect(bus.listening).toBe(1);
    p.tick();
    p.tick();
    expect(seen.length).toBe(2);
    off();
    expect(bus.listening).toBe(0);
    p.tick();
    expect(seen.length).toBe(2);
  });

  it('one listener that throws never stops the frame or the others', () => {
    const p = fakePage();
    const bus = createBus(p.win as never, p.doc as never);
    let after = 0;
    const off1 = bus.subscribe(() => {
      throw new Error('a broken component');
    });
    const off2 = bus.subscribe(() => {
      after++;
    });
    p.tick();
    expect(after).toBe(1);
    off1();
    off2();
  });

  it('the clock is the bus’s own: ms since it attached, and the time between frames', () => {
    const p = fakePage();
    const bus = createBus(p.win as never, p.doc as never);
    const a = bus.read();
    expect(a.ms).toBe(0);
    p.setNow(1250);
    const b = bus.read();
    expect(b.ms).toBe(250);
    expect(b.time).toBeCloseTo(0.25, 6);
  });

  it('finds the element sitting on a recorded rectangle when the kit page has none of the site’s selectors', () => {
    // DEA's kit has its own markup: the site's #home-hero-visual-container is not there, but the box that held it is
    const hero = new FakeElement('div', { left: 72, top: 199, width: 1296, height: 651 });
    const other = new FakeElement('section', { left: 0, top: 0, width: 1440, height: 900 });
    const doc = { body: { querySelectorAll: () => [other, hero] } } as never;
    expect(elementForRect([72, 199, 1296, 651], doc)).toBe(hero);
    // a full-screen wrapper that merely contains the rectangle is not taken: the quad would stretch over the page
    expect(elementForRect([72, 199, 200, 100], doc)).toBe(null);
    // nothing sits there: no element rather than the nearest one
    expect(elementForRect([0, 0, 200, 60], doc)).toBe(null);
    expect(elementForRect(null, doc)).toBe(null);
  });

  it('is emitted as the one file every kit ships, byte for byte', () => {
    // the generated module is the core file, so the unit tests above test exactly what a kit runs
    const source = readFileSync(new URL('../src/kit/bus.ts', import.meta.url), 'utf8');
    expect(BUS_SOURCE).toBe(source);
    for (const files of [
      projectFiles('vanilla', { mods: [], title: 'T', site: 'https://x.test', threeVersion: '170', hasMotion: false, heading: 'H' }),
      projectFiles('react', { mods: [], title: 'T', site: 'https://x.test', threeVersion: '170', hasMotion: false, heading: 'H' }),
      nextjsFiles({
        title: 'T',
        heading: 'H',
        three: '^0.170.0',
        hasMotion: false,
        hasShader: false,
        sceneClientSource: 'export default function Scene(){return null}',
      }),
    ]) {
      expect(files['runtime/bus.ts']).toBe(source);
    }
  });
});

describe('P1: the runner reads the bus and writes the DOM rectangles from it', () => {
  it('subscribes to window.__deaBus instead of adding wheel, scroll and pointer listeners of its own', () => {
    expect(REBUILD_RUNNER).toContain('window.__deaBus');
    const start = REBUILD_RUNNER.slice(REBUILD_RUNNER.indexOf('start() {'));
    const busBranch = start.slice(start.indexOf('if (bus) {'), start.indexOf('} else {'));
    expect(busBranch).toContain('bus.subscribe(');
    expect(busBranch).not.toContain("addEventListener('wheel'");
    expect(busBranch).not.toContain("addEventListener('scroll'");
    // the Framer component, which carries this file alone, keeps the fallback
    const fallback = start.slice(start.indexOf('} else {'));
    expect(fallback).toContain("addEventListener('wheel'");
  });

  it('registers each quad’s element and writes u_domXY / u_domWH from the live rectangle', () => {
    expect(REBUILD_RUNNER).toContain('bus.box(b.key,');
    expect(REBUILD_RUNNER).toContain('U[b.xy].value = [r.x, r.y];');
    expect(REBUILD_RUNNER).toContain('U[b.wh].value = [r.w, r.h];');
    expect(REBUILD_RUNNER).toContain('liveBoxes[b.key]');
    // a recorded rectangle is only the fallback: an element that is gone does not move the quad
    expect(REBUILD_RUNNER).toContain('const r = d && d.live ? d : null;');
  });

  it('takes the clock from the bus, and lets the scroll run past the range the probe saw', () => {
    expect(REBUILD_RUNNER).toContain('const nowMs = () => {');
    expect(REBUILD_RUNNER).toContain('const t0 = nowMs();');
    expect(REBUILD_RUNNER).toContain('nowMs() - t0');
    expect(REBUILD_RUNNER).not.toContain('Math.min(m.hi, Math.max(m.lo, L.scroll))');
    // the pointer is still held to what it was seen to move; the scroll is not
    expect(REBUILD_RUNNER).toContain("const cr = (v, lo, hi) => (m.kind === 'scroll' ? v : cl(v, lo, hi));");
  });
});

describe('P1: the DOM box each recorded rectangle was placed from', () => {
  const hud = new FakeElement('div', { left: 100, top: 200, width: 400, height: 120 }, { classes: ['hud'] });
  const nav = new FakeElement('nav', { left: 0, top: 0, width: 1200, height: 80 });

  function fakeDoc() {
    const all = [nav, hud];
    return {
      defaultView: { innerWidth: 1200, innerHeight: 800, getComputedStyle: () => ({ visibility: 'visible', display: 'block', opacity: '1' }) },
      body: { querySelectorAll: () => all, children: all },
      querySelectorAll(sel: string) {
        if (sel === '.hud') return [hud];
        if (sel === 'nav') return [nav];
        return [];
      },
    };
  }

  it('matches the element that fills the recorded rectangle, and says how well', () => {
    const run = new Function(`return (${DOM_BOX_MATCH});`)() as (rects: unknown[], doc: unknown) => RawDomMatch[];
    const out = run([{ program: 7, xy: 'u_domXY', wh: 'u_domWH', x: 104, y: 204, w: 392, h: 118 }], fakeDoc());
    expect(out.length).toBe(1);
    expect(out[0].selector).toBe('.hud');
    expect(out[0].iou).toBeGreaterThan(0.85);
    expect(out[0].tag).toBe('div');
    expect(out[0].classes).toContain('hud');
  });

  it('keeps a match only when the element really is the recorded box', () => {
    const m = (iou: number, rect: [number, number, number, number], matched: [number, number, number, number]): RawDomMatch => ({
      program: 1,
      xy: 'u_domXY',
      wh: 'u_domWH',
      rect,
      matched,
      selector: '.x',
      selectors: ['.x'],
      tag: 'div',
      id: null,
      classes: [],
      iou,
    });
    const { kept, missed } = keepDomMatches([
      m(0.94, [0, 0, 100, 100], [0, 0, 100, 100]),
      // a rounding difference: the size is the box's, the top-left is a pixel off
      m(0.42, [10, 10, 100, 100], [11, 11, 100, 100]),
      // not the box at all
      m(0.2, [0, 0, 100, 100], [0, 0, 900, 900]),
    ]);
    expect(kept.map((k) => k.iou)).toEqual([0.94, 0.42]);
    expect(missed.length).toBe(1);
  });

  it('joins the matches to the recording’s materials and writes pipeline.json’s domBoxes', () => {
    const pipeline = {
      materials: [
        { id: 3, program: 7, uniforms: { u_domXY: [100, 200], u_domWH: [400, 120] } },
        { id: 4, program: 9, uniforms: { u_progress: [0.5] } },
      ],
    } as unknown as PipelineDoc;
    const quads = domQuadsFromCapture([
      {
        id: 7,
        uniforms: [
          { name: 'u_domXY', v: [100, 200] },
          { name: 'u_domWH', v: [400, 120] },
        ],
      },
      // a single vec4 rectangle (Lusion's u_ufxRect)
      { id: 8, uniforms: [{ name: 'u_ufxRect', v: [1, 2, 30, 40] }] },
      { id: 9, uniforms: [{ name: 'u_progress', v: [0.5] }] },
    ]);
    expect(quads.map((q) => q.program)).toEqual([7, 8]);
    expect(quads[1]).toMatchObject({ xy: null, wh: null, x: 1, y: 2, w: 30, h: 40 });
    const kept = keepDomMatches([
      {
        program: 7,
        xy: 'u_domXY',
        wh: 'u_domWH',
        rect: [100, 200, 400, 120],
        matched: [100, 200, 400, 120],
        selector: '.hud',
        selectors: ['.hud'],
        tag: 'div',
        id: null,
        classes: ['hud'],
        iou: 1,
      },
    ]);
    expect(attachDomBoxes(pipeline, kept.kept)).toBe(1);
    expect(pipeline.domBoxes?.[0]).toMatchObject({ key: 'dom-3', material: 0, program: 7, selector: '.hud', rect: [100, 200, 400, 120] });
    // a run that matched nothing writes nothing rather than a made-up box
    const empty = { materials: [] } as unknown as PipelineDoc;
    expect(attachDomBoxes(empty, [])).toBe(0);
    expect(empty.domBoxes).toBeUndefined();
  });

  it('says in one line what matched and what did not', () => {
    const line = domSyncLine(
      [
        {
          program: 7,
          xy: 'u_domXY',
          wh: 'u_domWH',
          rect: [100, 200, 400, 120],
          matched: [100, 200, 400, 120],
          selector: '.hud',
          selectors: ['.hud'],
          tag: 'div',
          id: null,
          classes: [],
          iou: 0.97,
        },
      ],
      2,
      3,
    );
    expect(line).toContain('1 of 3');
    expect(line).toContain('.hud');
    expect(line).toContain('2 with no element');
  });
});

describe('P1: the kit’s page scrolls natively, unless --virtual-scroll is asked for', () => {
  const kit = (architecture: Record<string, unknown> = {}) =>
    nextjsFiles({
      title: 'Demo',
      heading: 'Demo',
      three: '^0.170.0',
      hasMotion: true,
      hasShader: true,
      sceneClientSource: 'export default function Scene(){return null}',
      architecture: {
        domSync: { detected: true, signals: ['pass 32 places its quad from a DOM rectangle'], quads: 1 },
        scroll: { mechanism: 'wheel', wheelRatio: 0.213, documentHeight: 6000 },
        ...architecture,
      },
    });

  it('emits a ScrollPane whose default is the document itself, and the virtual pane only behind the prop', () => {
    const pane = kit()['components/ScrollPane.tsx'];
    expect(pane).toContain('virtual = false');
    expect(pane).toContain('virtual ? (');
    expect(pane).toContain('function NativePane');
    expect(pane).toContain('function VirtualPane');
    // the native pane touches the page's height only, never its scroll
    const native = pane.slice(pane.indexOf('function NativePane'), pane.indexOf('function VirtualPane'));
    expect(native).not.toContain("addEventListener('wheel'");
    expect(native).not.toContain('preventDefault');
    expect(native).toContain('const ro = new ResizeObserver(fit);');
    // and the virtual pane publishes its position to the bus
    expect(pane).toContain('bus.setScroll(st.current, st.max);');
  });

  it('does not switch the kit to the virtual pane just because the site scrolls its content', () => {
    const layout = kit()['app/layout.tsx'];
    expect(layout).toContain('<ScrollPane ratio={0.213} height={6000}>');
    expect(layout).not.toContain(' virtual>');
    // the emitted pane's own default keeps it native even when rendered with no props at all
    expect(kit({ scroll: { mechanism: 'native', wheelRatio: 1, documentHeight: null } })['app/layout.tsx']).toContain('<ScrollPane ratio={1}>');
  });

  it('turns the virtual pane on with --virtual-scroll (architecture.virtualScroll)', () => {
    const layout = kit({ virtualScroll: true })['app/layout.tsx'];
    expect(layout).toContain('<ScrollPane ratio={0.213} height={6000} virtual>');
    expect(layout).toContain('--virtual-scroll');
  });

  it('gives the page the site’s measured height so the kit is never a shorter page', () => {
    expect(kit()['app/layout.tsx']).toContain('height={6000}');
    // a height read on a page whose document is only the viewport tall says nothing: no spacer is emitted for it
    const short = nextjsFiles({
      title: 'D',
      heading: 'D',
      three: '^0.170.0',
      hasMotion: false,
      hasShader: false,
      sceneClientSource: 'export default function Scene(){return null}',
      layout: { viewport: { width: 1440, height: 900 }, boxes: [], background: '#fff' } as never,
      architecture: { scroll: { mechanism: 'wheel', wheelRatio: 1, documentHeight: 900 } },
    });
    expect(short['app/layout.tsx']).not.toContain('height={900}');
  });

  it('reads the scroll from the bus in MotionSection, and the DOM rectangles from the bus in UfxOverlay', () => {
    const files = kit({
      domSync: {
        detected: true,
        signals: ['x'],
        quads: 1,
        boxes: [{ selector: '.hud', selectors: ['.hud'], rect: [100, 200, 400, 120] }],
      },
    });
    expect(files['components/MotionSection.tsx']).toContain("import { getBus } from '../runtime/bus';");
    expect(files['components/MotionSection.tsx']).toContain('bus.subscribe(read)');
    expect(files['components/MotionSection.tsx']).not.toContain('useScroll(');
    const ufx = files['components/UfxOverlay.tsx'];
    expect(ufx).toContain('bus.box(keys[i]');
    expect(ufx).toContain('const s = bus.read();');
    expect(ufx).not.toContain('el.getBoundingClientRect()');
    // the layout hands it the element the recorded rectangle was matched to, not a DEA-chosen section
    // the recorded rectangle travels with the selector: the kit falls back to the element sitting on it
    expect(files['app/layout.tsx']).toContain('<UfxOverlay targets={[{ selector: ".hud", selectors: [".hud"], rect: [100,200,400,120] }]} />');
    expect(ufx).toContain('bus.elementForRect(t.rect)');
  });
});

describe('P1: report/inputs.md', () => {
  const probe: ProbeData = {
    series: {
      '7|uProgress': [
        [0, 0],
        [100, 0.1],
        [200, 0.2],
        [300, 0.3],
        [400, 0.4],
        [500, 0.5],
        [600, 0.6],
        [700, 0.7],
        [800, 0.8],
        [900, 0.9],
      ],
      '7|uGrain': [
        [0, 5],
        [100, 3],
        [200, 8],
        [300, 1],
        [400, 9],
        [500, 2],
        [600, 7],
        [700, 4],
        [800, 6],
        [900, 0],
      ],
    },
    env: Array.from({ length: 10 }, (_, i) => [i * 100, i * 100, 0, 0, 1440, 900] as [number, number, number, number, number, number]),
  };
  const report = fitInputs(probe, { minR: 0.9 });

  it('lists every uniform that moved, with the best |r| even under the 0.9 bar', () => {
    const md = inputsMd({
      site: 'https://lusion.co',
      target: 'next',
      at: '2026-12-02T00:00:00.000Z',
      quick: false,
      probe: report,
      inputs: report.inputs,
      clocks: 2,
      scroll: {
        mechanism: 'wheel',
        wheelRatio: 0.213,
        documentHeight: 6000,
        evidence: ['a 400 px wheel moved div.content by 300 px'],
        fixedCount: 0,
        movingCount: 0,
        staticCount: 0,
        hasBackgroundTransitions: false,
      } as never,
      tape: { ratio: 4.7, stops: 9 },
      dom: {
        quads: 1,
        missed: 0,
        matched: [
          {
            program: 7,
            xy: 'u_domXY',
            wh: 'u_domWH',
            rect: [100, 200, 400, 120],
            matched: [100, 200, 400, 120],
            selector: '.hud',
            selectors: ['.hud'],
            tag: 'div',
            id: null,
            classes: ['hud'],
            iou: 1,
          },
        ],
      },
      trace: null,
      virtualScroll: false,
    });
    expect(md).toContain('# Live inputs');
    expect(md).toContain('## Every uniform that moved');
    // the scroll follows uProgress at r = 1; uGrain does not follow anything, and is still listed with its best r
    expect(md).toContain('`uProgress`');
    expect(md).toContain('`uGrain`');
    const grain = md.split('\n').find((l) => l.includes('uGrain')) as string;
    expect(grain).toMatch(/\| 0\.\d{1,3} \|/);
    expect(grain).not.toContain('**scroll**');
    // the DOM box table carries the element and the live binding
    expect(md).toContain('`div.hud`');
    expect(md).toContain('getBoundingClientRect()');
    expect(md).toContain('native document scroll (the default)');
  });

  it('says when the probe did not run and reads the trace instead, with its own best r', () => {
    const trace = {
      uniforms: [
        {
          program: '7',
          name: 'uTime',
          fn: 'uniform1f',
          calls: 10,
          first: [0],
          last: [9],
          min: 0,
          max: 9,
          series: Array.from({ length: 10 }, (_, i) => [i * 100, i] as [number, number]),
          driver: { kind: 'clock' } as never,
          setBy: null,
          stack: [],
        },
      ],
      env: Array.from({ length: 10 }, (_, i) => [i * 100, 0, 0.1 + i * 0.05, 0.5, 1440, 900] as [number, number, number, number, number, number]),
    } as never;
    const md = inputsMd({
      site: 'https://lusion.co',
      target: 'next',
      at: '2026-12-02T00:00:00.000Z',
      quick: true,
      probe: null,
      inputs: [],
      clocks: 1,
      scroll: null,
      tape: null,
      dom: null,
      trace,
      virtualScroll: true,
    });
    expect(md).toContain('the input probe did not run in this run');
    expect(md).toContain('`uTime`');
    expect(md).toContain('virtual (--virtual-scroll)');
    expect(md).toContain('No quad in this recording is placed from a DOM rectangle');
  });
});
