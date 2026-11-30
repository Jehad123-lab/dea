import { describe, expect, it } from 'vitest';
import { nextjsFiles } from '../src/extract/nextjs.ts';
import { REPLAY_PLAYER } from '../src/replay/player.ts';
import { REBUILD_RUNNER } from '../src/replay/runner.ts';
import { bundleStack, chooseStackTarget, detectStack, kitThreeRevision, mergeStack, type StackHit, stackDoc, stackLine, stackMd } from '../src/see/stack.ts';

// Round 75 (P0 of the Playback plan): stop freezing and breaking. The kit's frame loop keeps running through a bad frame,
// a lost WebGL context is handled instead of freezing the canvas, the scene fails inside its own error boundary instead of
// taking the page down, the scroll pane answers touch and the keyboard without breaking normal scrolling, the Ufx layer
// stops adding a DEA-made blue tint, and the kit says which stack the site is built with.

const nextKit = (o: Partial<Parameters<typeof nextjsFiles>[0]> = {}) =>
  nextjsFiles({
    title: 'Demo',
    heading: 'Demo',
    three: '^0.170.0',
    hasMotion: true,
    hasShader: true,
    sceneClientSource: 'export default function Scene(){return null}',
    architecture: {
      domSync: { detected: true, signals: ['pass 32 places its quad from a DOM rectangle'], quads: 1 },
      scroll: { mechanism: 'wheel', wheelRatio: 1 },
    },
    ...o,
  });

describe('Round 75: the frame loop never dies on one bad frame', () => {
  const start = (src: string) => {
    const i = src.indexOf('start() {');
    return src.slice(i, src.indexOf('start() {', i + 1) > 0 ? src.indexOf('start() {', i + 1) : i + 2600);
  };

  it('books the next frame before running this one, so a throw costs a frame and not the loop', () => {
    for (const [what, src] of [
      ['the editable rebuild', REBUILD_RUNNER],
      ['the capture replay', REPLAY_PLAYER],
    ] as const) {
      const body = start(src);
      const raf = body.indexOf('requestAnimationFrame(');
      const render = Math.min(...[body.indexOf('renderFrames(1)'), body.indexOf('step();')].filter((n) => n >= 0));
      expect(raf, `${what}: no requestAnimationFrame in start()`).toBeGreaterThan(-1);
      expect(render, `${what}: nothing renders in start()`).toBeGreaterThan(-1);
      expect(raf, `${what}: the next frame is booked after the frame runs`).toBeLessThan(render);
      expect(body, `${what}: no try/catch around the frame`).toContain('try {');
      expect(body, `${what}: no catch around the frame`).toContain('catch (e)');
      // a run of bad frames is the real failure: 30 in a row, then stop and say so
      expect(body).toContain('MAX_BAD');
      expect(src).toContain('bad >= MAX_BAD');
      expect(src).toContain("dispatchEvent(new CustomEvent('dea-kit-fatal'");
    }
  });

  it('says each distinct error once and keeps the list on window.__deaKit in dev', () => {
    for (const src of [REBUILD_RUNNER, REPLAY_PLAYER]) {
      expect(src).toContain("console.warn('[dea kit] ' + m)");
      expect(src).toContain('if (!said.has(m))');
      expect(src).toContain('window.__deaKit = ');
      expect(src).toContain('deadev');
    }
  });

  it('stops cleanly: the queued frame does nothing once the loop is stopped', () => {
    for (const src of [REBUILD_RUNNER, REPLAY_PLAYER]) {
      expect(src).toContain('if (!running) return;');
      expect(src).toMatch(/stop\(\) \{\n\s+running = false;/);
      expect(src).toContain('cancelAnimationFrame(raf)');
    }
  });
});

describe('Round 75: a lost WebGL context is handled', () => {
  it('prevents the loss and rebuilds the graph from pipeline.json when the browser gives the context back', () => {
    expect(REBUILD_RUNNER).toContain("addEventListener('webglcontextlost'");
    expect(REBUILD_RUNNER).toContain('e.preventDefault()');
    expect(REBUILD_RUNNER).toContain("addEventListener('webglcontextrestored'");
    // the same pipeline, mounted again, carrying the live inputs the page had
    expect(REBUILD_RUNNER).toContain('onContextRestored');
    expect(REBUILD_RUNNER).toContain('current = createRebuild(c, data, make())');
    expect(REBUILD_RUNNER).toContain('getInput() {');
    expect(REBUILD_RUNNER).toContain('createRebuild(c, data, make())');
  });

  it('the replay says it needs a remount rather than guessing a rebuild', () => {
    expect(REPLAY_PLAYER).toContain("addEventListener('webglcontextlost'");
    expect(REPLAY_PLAYER).toContain('mount it again to replay the capture');
  });
});

describe('Round 75: the generated Next.js kit', () => {
  const files = nextKit();

  it('wraps the scene in KitErrorBoundary, with the kit’s own still as the fallback', () => {
    const page = files['app/page.tsx'];
    const boundary = files['components/KitErrorBoundary.tsx'];
    expect(page).toContain("import KitErrorBoundary from '../components/KitErrorBoundary'");
    expect(page.indexOf('<KitErrorBoundary>')).toBeGreaterThan(-1);
    expect(page.indexOf('<Scene />')).toBeGreaterThan(page.indexOf('<KitErrorBoundary>'));
    expect(page.indexOf('</KitErrorBoundary>')).toBeGreaterThan(page.indexOf('<Scene />'));
    // the text and the links are outside the boundary: a dead scene must not take the page with it
    expect(page.indexOf('<PageContent />')).toBeGreaterThan(page.indexOf('</KitErrorBoundary>'));
    expect(boundary).toContain('getDerivedStateFromError');
    expect(boundary).toContain('/rebuild/poster.png');
    expect(boundary).toContain("addEventListener('dea-kit-fatal'");
    expect(boundary).toContain('The page still works.');
  });

  it('drags only with a touch or a pen, and answers the keys of a normal scroller', () => {
    const pane = files['components/ScrollPane.tsx'];
    expect(pane).toContain("if (e.pointerType === 'mouse'");
    for (const k of ["'PageDown'", "'PageUp'", "'ArrowDown'", "'ArrowUp'", "'Home'", "'End'"]) expect(pane).toContain(k);
    expect(pane).toContain("addEventListener('keydown', onKey)");
    expect(pane).toContain('e.preventDefault();');
    // a pane with nothing below the fold hands the wheel back to the browser
    expect(pane).toContain('if (state.current.max <= 0) return;');
    expect(pane).toContain("touchAction: 'pan-y pinch-zoom'");
  });

  it('UfxOverlay adds no colour of its own and draws nothing without the site’s captured program', () => {
    const ufx = files['components/UfxOverlay.tsx'];
    expect(ufx).not.toContain('0.35, 0.55, 1');
    expect(ufx).not.toContain('u_color');
    expect(ufx).not.toContain('const FRAG');
    expect(ufx).toContain('if (!fragment || fragment.indexOf');
    expect(ufx).toContain('return null;');
    expect(files['app/layout.tsx']).toContain('Ufx: no captured program');
  });

  it('is not written at all when the site has no DOM-to-WebGL layer', () => {
    const plain = nextKit({ architecture: null });
    expect(plain['components/UfxOverlay.tsx']).toBeUndefined();
  });
});

describe('Round 75: the site’s stack, read from what it shipped', () => {
  // the three sites' own script text, cut down to the markers that were found in them on 2026-11-30
  const lusion = [
    {
      url: 'https://lusion.co/_astro/hoisted.CUO_IjfL.js',
      text: '/* three.js license */ const REVISION = "158"; window.__THREE__ = REVISION; class ScreenPaint {} class Ufx {}',
    },
  ];
  const igloo = [
    { url: 'https://www.igloo.inc/assets/index-2e130bc1.js', text: 'function __svelte_meta(){} import("./App3D-d68cb154.js")' },
    { url: 'https://www.igloo.inc/assets/App3D-d68cb154.js', text: 'const REVISION = "165"; window.__THREE__ = REVISION;' },
  ];
  const jehad = [
    { url: 'https://jehaduddin.vercel.app/assets/index-abc12345.js', text: 'react-dom.production.min.js' },
    { url: 'https://jehaduddin.vercel.app/assets/r3f-mHTrlXT1.js', text: '__r3f @react-three/fiber' },
    { url: 'https://jehaduddin.vercel.app/assets/three-DVjc41Gk.js', text: 'const REVISION = "170"; window.__THREE__ = REVISION;' },
  ];

  it('reads three.js and Astro from lusion.co', () => {
    const hits = mergeStack([], bundleStack(lusion));
    const three = hits.find((h) => h.id === 'three');
    expect(three?.version).toBe('r158');
    expect(three?.label).toBe('Verified');
    expect(three?.evidence[0].pointer).toContain('/_astro/');
    expect(hits.find((h) => h.id === 'astro')?.label).toBe('Inferred');
    const target = chooseStackTarget(hits);
    expect(target.value).toBe('three');
    expect(target.why).toContain('Astro has no DEA kit');
  });

  it('reads three.js r165 and Svelte from igloo.inc, in the chunk that arrives late', () => {
    const hits = mergeStack([], bundleStack(igloo));
    expect(hits.find((h) => h.id === 'three')?.version).toBe('r165');
    expect(hits.find((h) => h.id === 'svelte')?.label).toBe('Inferred');
    expect(chooseStackTarget(hits).value).toBe('three');
    // Svelte has no DEA kit: the shell says so instead of writing Svelte code
    expect(chooseStackTarget(hits).why).toContain('Svelte');
  });

  it('reads React, React Three Fiber and three.js r170 from jehaduddin.vercel.app', () => {
    const hits = mergeStack([], bundleStack(jehad));
    expect(hits.find((h) => h.id === 'react')?.label).toBe('Inferred');
    expect(hits.find((h) => h.id === 'r3f')?.label).toBe('Inferred');
    expect(hits.find((h) => h.id === 'three')?.version).toBe('r170');
    const target = chooseStackTarget(hits);
    expect(target.value).toBe('react');
    expect(target.scene).toBe('r3f');
  });

  it('a runtime marker beats a string in a bundle, and both evidences stay', () => {
    const base: StackHit[] = [
      {
        id: 'three',
        name: 'three.js',
        category: '3d / webgl',
        version: 'r165',
        label: 'Verified',
        versionLabel: 'Verified',
        evidence: [{ source: 'global', pointer: 'window.__THREE__', excerpt: '165' }],
      },
    ];
    const merged = mergeStack(base, bundleStack(igloo));
    const three = merged.find((h) => h.id === 'three');
    expect(three?.label).toBe('Verified');
    expect(three?.version).toBe('r165');
    expect(three?.evidence.map((e) => e.pointer)).toEqual(['window.__THREE__', 'https://www.igloo.inc/assets/App3D-d68cb154.js']);
  });

  it('writes the decision, the versions and the evidence as data and as a report', () => {
    const hits = mergeStack([], bundleStack(lusion));
    const doc = stackDoc({ site: 'https://lusion.co', hits, target: chooseStackTarget(hits), kitThree: kitThreeRevision('r158', true) });
    expect(doc.engine).toMatchObject({ name: 'three.js', version: 'r158', label: 'Verified' });
    expect(doc.ui).toBeNull();
    expect(doc.builder).toMatchObject({ name: 'Astro', label: 'Inferred' });
    expect(doc.target.value).toBe('three');
    expect(doc.versions.three).toMatchObject({ site: 'r158', kit: 'r170' });
    expect(doc.versions.three?.why).toContain('r170');
    const md = stackMd(doc);
    expect(md).toContain('# Stack: lusion.co');
    expect(md).toContain('three.js r158');
    expect(md).toContain('`--to three`');
    expect(md).toContain('✔ Verified');
    expect(stackLine(doc)).toContain('stack: three.js r158');
    expect(stackLine(doc)).toContain('--to three');
  });

  it('says so rather than guessing when nothing is recognised', () => {
    const doc = stackDoc({ site: 'https://example.test', hits: [], target: chooseStackTarget([]) });
    expect(doc.engine).toBeNull();
    expect(doc.target.needsYourCall).toBe(true);
    expect(stackLine(doc)).toContain('nothing recognised');
    expect(stackLine(doc)).toContain('needs your call');
  });
});

describe('Round 75: the new detection rules', () => {
  const base = {
    probes: {} as Record<string, unknown>,
    meta: {} as Record<string, string>,
    scripts: [] as string[],
    requestUrls: [] as string[],
    htmlClass: '',
    htmlAttrs: {},
    documentHeaders: {},
  };

  it('reads /_astro/ as an Astro build, labelled Inferred', () => {
    const hits = detectStack({ ...base, requestUrls: ['https://x.test/_astro/hoisted.abc.js'] });
    expect(hits.find((h) => h.id === 'astro')).toMatchObject({ name: 'Astro', label: 'Inferred' });
  });

  it('reads R3F from its own marker on the scene objects, labelled Verified', () => {
    const hits = detectStack({ ...base, probes: { r3f: true } });
    expect(hits.find((h) => h.id === 'r3f')).toMatchObject({ name: 'React Three Fiber', label: 'Verified' });
  });

  it('reads Svelte from the scope class a compiled component leaves on its elements', () => {
    const hits = detectStack({ ...base, probes: { svelteClasses: 12 } });
    expect(hits.find((h) => h.id === 'svelte')).toMatchObject({ name: 'Svelte', label: 'Inferred' });
  });

  it('names the Next.js router from the payload it streams', () => {
    const app = detectStack({ ...base, probes: { next: '15.0.0', nextAppRouter: true } }).find((h) => h.id === 'next');
    expect(app?.why).toContain('App Router');
    const pages = detectStack({ ...base, probes: { next: '13.4.0', nextData: true } }).find((h) => h.id === 'next');
    expect(pages?.why).toContain('Pages Router');
  });
});
