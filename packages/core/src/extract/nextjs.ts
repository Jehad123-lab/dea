// Scalable React / Next.js App Router code generator:
// Converts HeroLayout / PageLayer into semantic, responsive sections (flex/grid + fluid clamp() sizing)
// powered by motion/react (useScroll + useTransform) and Lenis smooth scroll, instead of raw fixed-px DOM dumps.

import { BUS_SOURCE } from '../kit/bus.source.ts';
import type { HeroLayout } from './generate.ts';
import { hoverCss } from './hover.ts';
import type { PageKey } from './pagelayer.ts';

export interface ResponsiveItem {
  id: string;
  tag: string;
  text: string;
  html?: string;
  src?: string;
  kind: 'text' | 'img' | 'video' | 'svg' | 'shape';
  fixed: boolean;
  kf?: PageKey[];
  win?: [number, number];
  xPct: number;
  wPct: number;
  y: number;
  h: number;
  fontSizeClamp?: string;
  style: Record<string, string>;
}

export interface LayoutSection {
  id: string;
  role: 'header' | 'section';
  yStart: number;
  yEnd: number;
  columns: number;
  items: ResponsiveItem[];
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Fluid CSS clamp() from a measured desktop px value at reference viewport width. */
export function fluidClamp(px: number, vwWidth = 1440, minScale = 0.65): string {
  const min = Math.max(12, Math.round(px * minScale));
  const max = Math.round(px * 1.15);
  const vw = r2((px / vwWidth) * 100);
  return `clamp(${min}px, ${vw}vw, ${max}px)`;
}

/** Group HeroLayout / PageLayer elements into semantic fixed headers and vertical responsive sections. */
export function groupLayoutSections(layout: HeroLayout): {
  sections: LayoutSection[];
  wheelRatio: number;
  background: string | null;
} {
  const vw = Math.max(320, layout.viewport.width);
  const items: ResponsiveItem[] = [];
  const allowedTags = new Set(['h1', 'h2', 'h3', 'h4', 'p', 'span', 'a', 'li', 'small', 'strong', 'em', 'button']);

  for (let i = 0; i < layout.boxes.length; i++) {
    const b = layout.boxes[i] as HeroLayout['boxes'][number] & { fx?: number; win?: [number, number]; kf?: PageKey[] };
    const tag = allowedTags.has(b.tag) ? b.tag : 'div';
    const fixed = Boolean(b.win || b.fx === 1);
    items.push({
      id: `box-${i}`,
      tag,
      text: b.text,
      ...(b.rich && /<span style=|<br>/.test(b.rich) ? { html: b.rich } : {}),
      kind: 'text',
      fixed,
      kf: b.kf,
      win: b.win,
      xPct: r2((b.x / vw) * 100),
      wPct: r2((b.w / vw) * 100),
      y: Math.round(b.y),
      h: Math.round(b.h),
      fontSizeClamp: fluidClamp(b.fontSize, vw),
      style: {
        fontFamily: b.fontFamily,
        fontSize: fluidClamp(b.fontSize, vw),
        fontWeight: String(b.fontWeight),
        lineHeight: b.lineHeight,
        color: b.color,
        textAlign: b.textAlign,
        ...(b.letterSpacing && b.letterSpacing !== 'normal' ? { letterSpacing: b.letterSpacing } : {}),
      },
    });
  }

  for (let i = 0; i < (layout.graphics ?? []).length; i++) {
    const g = layout.graphics![i] as NonNullable<HeroLayout['graphics']>[number] & { fx?: number; win?: [number, number]; kf?: PageKey[] };
    const fixed = Boolean(g.win || g.fx === 1);
    items.push({
      id: `gfx-${i}`,
      tag: g.kind === 'video' ? 'video' : g.kind === 'img' ? 'img' : 'div',
      text: '',
      ...(g.kind === 'svg' ? { html: g.svg ?? '' } : { src: g.src ?? '' }),
      kind: g.kind === 'svg' ? 'svg' : g.kind === 'video' ? 'video' : 'img',
      fixed,
      kf: g.kf,
      win: g.win,
      xPct: r2((g.x / vw) * 100),
      wPct: r2((g.w / vw) * 100),
      y: Math.round(g.y),
      h: Math.round(g.h),
      style: {
        width: '100%',
        maxWidth: `${Math.round(g.w)}px`,
        height: 'auto',
        objectFit: g.fit || 'cover',
        borderRadius: '12px',
      },
    });
  }

  const fixedItems = items.filter((it) => it.fixed);
  const flowItems = items.filter((it) => !it.fixed).sort((a, b) => a.y - b.y);

  const sections: LayoutSection[] = [];
  if (fixedItems.length) {
    sections.push({
      id: 'header',
      role: 'header',
      yStart: 0,
      yEnd: Math.max(...fixedItems.map((it) => it.y + it.h), 80),
      columns: Math.min(4, Math.max(1, fixedItems.length)),
      items: fixedItems,
    });
  }

  // Band flow items into responsive vertical sections (gap > 140px starts a new section)
  let current: ResponsiveItem[] = [];
  let bandEnd = 0;
  const flush = () => {
    if (!current.length) return;
    const yStart = Math.min(...current.map((c) => c.y));
    const yEnd = Math.max(...current.map((c) => c.y + c.h));
    // Estimate columns if items sit side-by-side in similar y-range
    const distinctRows = new Set(current.map((c) => Math.round(c.y / 80)));
    const columns = current.length > 1 && distinctRows.size === 1 ? Math.min(3, current.length) : 1;
    sections.push({
      id: `section-${sections.length + 1}`,
      role: 'section',
      yStart,
      yEnd,
      columns,
      items: current,
    });
    current = [];
  };

  for (const it of flowItems) {
    if (current.length && it.y - bandEnd > 140) flush();
    current.push(it);
    bandEnd = Math.max(bandEnd, it.y + it.h);
  }
  flush();

  return {
    sections,
    wheelRatio: layout.page?.wheelRatio ?? 1,
    background: layout.background ?? null,
  };
}

export function nextjsFiles(o: {
  title: string;
  heading: string;
  three: string;
  hasMotion: boolean;
  hasShader: boolean;
  shaderImportFile?: string;
  layout?: HeroLayout | null;
  sceneClientSource: string;
  /** what the render graph and the scroll read found: the DOM quads and the scroll mechanism the rebuild reproduces */
  architecture?: {
    domSync?: {
      detected: boolean;
      signals: string[];
      quads?: number;
      /** P1: the element each recorded quad is placed from (its selector and the alternatives), matched at the recorded moment */
      boxes?: Array<{ selector: string; selectors?: string[]; rect?: [number, number, number, number] }>;
    } | null;
    scroll?: { mechanism: 'native' | 'wheel' | 'unknown'; wheelRatio?: number | null; documentHeight?: number | null } | null;
    /**
     * P1: `--virtual-scroll` — the pane moves its content itself, the way a site that does not scroll its window does. Off by
     * default: the kit's page scrolls natively (keyboard, anchors, find-in-page, momentum, a real scrollbar).
     */
    virtualScroll?: boolean;
    /** the site's own fragment shader of a DOM quad, when one was extracted (a GLSL file under public/rebuild/shaders) */
    ufxFragment?: string | null;
  } | null;
}): Record<string, string> {
  const files: Record<string, string> = {};
  const grouped = o.layout ? groupLayoutSections(o.layout) : null;
  const wheelRatio = grouped?.wheelRatio ?? o.architecture?.scroll?.wheelRatio ?? 1;
  // P1: a native page unless --virtual-scroll asked for the pane. The mechanism the site uses is recorded and reported, but it
  // no longer decides the kit's shell: a page that cannot be scrolled the normal way is a broken page (chapter 12).
  const virtualScroll = Boolean(o.architecture?.virtualScroll);
  const domSync = Boolean(o.architecture?.domSync?.detected);
  const domBoxes = o.architecture?.domSync?.boxes ?? [];

  // P1: every kit ships the one input bus (runtime/bus.ts), so time, pointer, scroll, viewport and the live DOM rectangles are
  // read in one place. The same bytes go into the three, react and next kits.
  files['runtime/bus.ts'] = BUS_SOURCE;

  files['package.json'] = `${JSON.stringify(
    {
      name: 'dea-next-app',
      private: true,
      scripts: { dev: 'next dev', build: 'next build', start: 'next start' },
      dependencies: {
        next: '^15.0.0',
        react: '^19.0.0',
        'react-dom': '^19.0.0',
        motion: '^12.0.0',
        lenis: '^1.1.0',
        three: o.three,
        '@react-three/fiber': '^9.0.0',
        gsap: '^3.12.5',
      },
      devDependencies: {
        '@types/node': '^22.0.0',
        '@types/react': '^19.0.0',
        typescript: '^5.6.0',
      },
    },
    null,
    2,
  )}\n`;

  files['tsconfig.json'] = `${JSON.stringify(
    {
      compilerOptions: {
        target: 'ES2022',
        lib: ['dom', 'dom.iterable', 'esnext'],
        allowJs: true,
        skipLibCheck: true,
        strict: true,
        noEmit: true,
        esModuleInterop: true,
        module: 'esnext',
        moduleResolution: 'bundler',
        resolveJsonModule: true,
        isolatedModules: true,
        jsx: 'preserve',
        incremental: true,
        plugins: [{ name: 'next' }],
        paths: { '@/*': ['./*'] },
      },
      include: ['next-env.d.ts', '**/*.ts', '**/*.tsx', '.next/types/**/*.ts'],
      exclude: ['node_modules'],
    },
    null,
    2,
  )}\n`;

  files['next.config.mjs'] = `/** @type {import('next').NextConfig} */
const nextConfig = {
  images: { unoptimized: true },
};
export default nextConfig;
`;

  files['app/globals.css'] = `@import '../tokens/tokens.css';
@import '../motion/keyframes.css';
${o.layout ? hoverCss(o.layout) : ''}

*, *::before, *::after { box-sizing: border-box; }
html, body {
  margin: 0;
  padding: 0;
  width: 100%;
  min-height: 100%;
  overflow-x: hidden;
  ${grouped?.background ? `background: ${grouped.background};` : ''}
}

.dea-shell {
  position: relative;
  z-index: 1;
  width: 100%;
  min-height: 100dvh;
}

.dea-header {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: clamp(16px, 2vw, 32px) clamp(20px, 4vw, 64px);
}

.dea-section {
  width: min(1440px, 100%);
  margin: 0 auto;
  padding: clamp(48px, 8vh, 120px) clamp(20px, 5vw, 72px);
  display: grid;
  gap: clamp(16px, 2.5vw, 40px);
}
`;

  files['components/SmoothScroll.tsx'] = `'use client';

import { useEffect, type ReactNode } from 'react';
import Lenis from 'lenis';

export default function SmoothScroll({ children }: { children: ReactNode }) {
  useEffect(() => {
    const lenis = new Lenis({
      lerp: 0.1,
      wheelMultiplier: ${wheelRatio},
      smoothWheel: true,
    });
    let raf = 0;
    const tick = (time: number) => {
      lenis.raf(time);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      lenis.destroy();
    };
  }, []);

  return <>{children}</>;
}
`;

  // ---- Round 74: the scroll and DOM-to-WebGL code the site actually runs, as code the rebuild can run too --------
  // Rule of DEA's kit: nothing here is presented as the site's own code. What the run measured (the scroll mechanism, the px
  // of page a wheel px moves, the page height, the rectangle uniforms) is passed in from the kit; the way DEA implements the
  // behaviour around those numbers is DEA's own, and each file says so.
  const ratio = o.architecture?.scroll?.wheelRatio ?? grouped?.wheelRatio ?? null;
  // a virtual-scroll page's document is the viewport tall (the content is one fixed block), so a height read there says
  // nothing about how far the kit can scroll: the kit measures its own content instead
  const measuredHeight = o.architecture?.scroll?.documentHeight ?? null;
  const viewportHeight = o.layout?.viewport?.height ?? null;
  const docHeight = measuredHeight != null && (!viewportHeight || measuredHeight > viewportHeight * 1.2) ? measuredHeight : null;
  files['components/ScrollPane.tsx'] = `'use client';

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { getBus } from '../runtime/bus';

/**
 * The page's scroll (P1 of the Playback plan, chapter 12).
 *
 * Native by default: the document scrolls as a document does, so the keyboard, anchors, Ctrl+F, the scrollbar and the browser's
 * own momentum all work, and the bus reads window.scrollY like any other page input. The pane only makes sure the page is as
 * tall as the site's was: a kit whose content is shorter than the site's gets a spacer at the end (the measured page height),
 * never a shorter page than the one it replaces.
 *
 * --virtual-scroll turns the other mode on: the content is one fixed block moved by a wheel step, a touch drag or the keys, as a
 * site that does not scroll its window does. It is opt-in because a page that cannot be scrolled the normal way is a broken
 * page: before P1 the mere measurement of a wheel scroll switched every kit to this pane.
 *
 * The numbers that came from the site (the px of page a wheel px moves, the page height) are props; the pane's easing, limits and
 * keys are DEA's own. The scroll position it publishes goes through the bus, so motion/react, the Ufx layer and the runner read
 * the same scroll.
 */
/** DEA's own smoothing and input limits — not read from the site */
const EASE = 12;
const WHEEL_LIMIT = 200;
const MIN_STEP = 0.1;
const KEY_STEP = 80;

/** the page's scroll in px, from the bus: the same number a native page's window.scrollY gives and a virtual pane publishes */
export function useScrollPx(): number {
  const [px, setPx] = useState(0);
  useEffect(() => {
    const bus = getBus();
    const read = () => setPx(bus.read().scroll.y);
    read();
    return bus.subscribe(read);
  }, []);
  return px;
}

const ScrollContext = createContext<{ moveBy: (px: number) => void }>({ moveBy: () => {} });
export const useVirtualScroll = () => useContext(ScrollContext);

/** a native page: the document scrolls itself; a spacer makes it as tall as the site's page was */
function NativePane({ children, ratio, height }: { children: ReactNode; ratio: number; height?: number | null }) {
  const content = useRef<HTMLDivElement>(null);
  const [gap, setGap] = useState(0);
  useEffect(() => {
    const bus = getBus();
    bus.setRatio(ratio);
    const fit = () => {
      const h = content.current ? content.current.getBoundingClientRect().height : 0;
      setGap(height && h > 0 && height > h + 2 ? Math.round(height - h) : 0);
    };
    fit();
    const ro = new ResizeObserver(fit);
    if (content.current) ro.observe(content.current);
    window.addEventListener('resize', fit);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', fit);
    };
  }, [height, ratio]);
  return (
    <>
      <div ref={content}>{children}</div>
      {gap > 0 ? <div aria-hidden style={{ height: gap }} /> : null}
    </>
  );
}

function VirtualPane({ children, ratio, height }: { children: ReactNode; ratio: number; height?: number | null }) {
  const content = useRef<HTMLDivElement>(null);
  const state = useRef({ current: 0, target: 0, max: 0, velocity: 0, drag: null as null | { y: number }, samples: [] as Array<{ t: number; y: number }> });
  // the measured props, read inside the one effect that runs for the life of the component
  const measured = useRef({ ratio, height });
  measured.current = { ratio, height };

  useEffect(() => {
    const bus = getBus();
    bus.setRatio(measured.current.ratio);
    const clamp = (v: number) => Math.max(0, Math.min(state.current.max, v));
    const measure = () => {
      const documented = measured.current.height;
      const h = documented ?? (content.current ? content.current.scrollHeight : 0);
      state.current.max = Math.max(0, h - window.innerHeight);
      state.current.target = Math.max(0, Math.min(state.current.target, state.current.max));
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (content.current) ro.observe(content.current);
    const onWheel = (e: WheelEvent) => {
      // nothing below the fold: the browser keeps the wheel (and with it the page's own scrolling)
      if (state.current.max <= 0) return;
      // the measured ratio: a wheel event of this many px moves this much page
      const d = Math.max(-WHEEL_LIMIT, Math.min(WHEEL_LIMIT, e.deltaY)) * measured.current.ratio;
      state.current.target = clamp(state.current.target + d);
    };
    // a drag is a touch or a pen: pointerdown fires for a mouse too, and scrolling the page out from under a text selection
    // was the wrong answer to a mouse drag (Round 75)
    const down = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' || state.current.max <= 0) return;
      state.current.drag = { y: e.clientY };
      state.current.samples = [{ t: performance.now(), y: e.clientY }];
      state.current.velocity = 0;
    };
    const move = (e: PointerEvent) => {
      const d = state.current.drag;
      if (!d) return;
      const dy = d.y - e.clientY;
      d.y = e.clientY;
      state.current.target = clamp(state.current.target + dy);
      const now = performance.now();
      state.current.samples = [...state.current.samples.filter((s) => now - s.t < 100), { t: now, y: e.clientY }];
    };
    const up = () => {
      if (!state.current.drag) return;
      state.current.drag = null;
      const s = state.current.samples;
      if (s.length >= 2) {
        const a = s[0] as { t: number; y: number };
        const b = s[s.length - 1] as { t: number; y: number };
        const dt = Math.max(1, b.t - a.t) / 1000;
        state.current.velocity = (a.y - b.y) / dt;
      }
    };
    // the keys a normal scroller answers to (Round 75): a fixed page with no scrollbar had no keyboard at all
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (/^(input|textarea|select|button)$/i.test(t.tagName) || t.isContentEditable)) return;
      if (state.current.max <= 0) return;
      const page = window.innerHeight * 0.9;
      const k = e.key;
      if (k === ' ' || k === 'Spacebar' || k === 'PageDown') state.current.target = clamp(state.current.target + page);
      else if (k === 'PageUp') state.current.target = clamp(state.current.target - page);
      else if (k === 'ArrowDown') state.current.target = clamp(state.current.target + KEY_STEP);
      else if (k === 'ArrowUp') state.current.target = clamp(state.current.target - KEY_STEP);
      else if (k === 'Home') state.current.target = 0;
      else if (k === 'End') state.current.target = state.current.max;
      else return;
      e.preventDefault();
    };
    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', measure);
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const st = state.current;
      if (Math.abs(st.velocity) > 1) {
        // released drag: DEA's own friction, the faster the fling the lower it is
        const speed = Math.min(1, Math.abs(st.velocity) / 5);
        const friction = 2.1 + (1.9 - 2.1) * speed;
        st.velocity += -friction * st.velocity * dt;
        st.target = Math.max(0, Math.min(st.max, st.target + st.velocity * dt));
      }
      const d = st.target - st.current;
      st.current += Math.abs(d) < MIN_STEP ? d : d * (1 - Math.exp(-EASE * dt));
      if (content.current) content.current.style.transform = 'translate3d(0px, ' + -st.current + 'px, 0px)';
      // the page's scroll IS this pane: the bus is told where it is, and measures the DOM boxes again as they move
      bus.setScroll(st.current, st.max);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', measure);
    };
  }, []);

  const moveBy = (px: number) => {
    state.current.target = Math.max(0, Math.min(state.current.max, state.current.target + px));
  };

  return (
    <ScrollContext.Provider value={{ moveBy }}>
      <div
        ref={content}
        // pan-y and pinch-zoom stay the browser's: a vertical pan has nothing to move (the pane owns it) and zoom stays possible
        style={{ position: 'fixed', top: 0, left: 0, width: '100%', willChange: 'transform', touchAction: 'pan-y pinch-zoom' }}
      >
        {children}
      </div>
    </ScrollContext.Provider>
  );
}

export default function ScrollPane({
  children,
  virtual = false,
  ratio = 1,
  height,
}: {
  children: ReactNode;
  /** --virtual-scroll: the content moves, the window does not (off by default: the document scrolls) */
  virtual?: boolean;
  /** px of page per px of wheel, measured on the site */
  ratio?: number;
  /** the page's full height in px, measured on the site */
  height?: number | null;
}) {
  return virtual ? (
    <VirtualPane ratio={ratio} height={height}>
      {children}
    </VirtualPane>
  ) : (
    <NativePane ratio={ratio} height={height}>
      {children}
    </NativePane>
  );
}
`;

  if (virtualScroll) {
    files['components/DomRange.tsx'] = `'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import { useScrollPx } from './ScrollPane';

/** Lusion's ScrollDomRange: where an element is on screen, as numbers, not as a scroll event. */
export interface DomRangeValues {
  /** -1 while the element enters from below, 0 while it covers its range, +1 as it leaves at the top */
  ratio: number;
  /** one linear -1 to 1 across the whole time it is visible */
  screenRatio: number;
  isActive: boolean;
}

/**
 * Measure an element once (on mount and on resize), then offset the cached page position by the scroll each frame: no
 * layout read while scrolling, which is what keeps a page of tracked elements smooth. Scope it to a component that
 * needs the value (a section that fades, a shader that reads it), not to the whole page.
 */
export function useDomRange(ref: RefObject<HTMLElement | null>): DomRangeValues {
  const scroll = useScrollPx();
  const base = useRef<{ top: number; height: number } | null>(null);
  const [, bump] = useState(0);
  useEffect(() => {
    const measure = () => {
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      base.current = { top: r.top + window.scrollY + (window.scrollY === 0 ? scroll : 0), height: r.height };
      bump((n) => n + 1);
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (ref.current) ro.observe(ref.current);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [ref]);
  const vh = typeof window === 'undefined' ? 900 : window.innerHeight;
  const b = base.current;
  if (!b) return { ratio: 0, screenRatio: 0, isActive: true };
  const screenY = b.top - scroll;
  const ratio = Math.max(-1, Math.min(1, (vh - screenY) / (vh + b.height) * 2 - 1));
  return { ratio, screenRatio: ratio, isActive: screenY < vh && screenY + b.height > 0 };
}
`;
  }

  if (domSync) {
    // P1: the quad's rectangle is the element's live rectangle, read through the bus on scroll and on resize (the element each
    // recorded rectangle was matched to at the recorded moment, pipeline.json "domBoxes"); the recorded numbers are the fallback.
    const _boxTargets = domBoxes.length
      ? domBoxes.map((b) => ({ selector: b.selector, selectors: b.selectors ?? [b.selector] }))
      : [{ selector: '.dea-section', selectors: ['.dea-section', '.dea-header'] }];
    files['components/UfxOverlay.tsx'] = `'use client';

import { useEffect, useRef } from 'react';
import { getBus } from '../runtime/bus';

/**
 * The DOM-to-WebGL sync the site runs (Lusion's Ufx): every watched DOM element gets a WebGL twin, a quad placed on the
 * element's own rectangle. On the site that quad is drawn inside its post chain with the program the site compiled; DEA can
 * only repeat it with that same captured program, so this component draws nothing until one is captured.
 *
 * Round 75 removed the DEA-written tint that used to run here by default. It was DEA's own colour (a blue wash) over a layer
 * the site never had, outside the post chain, and it changed the page for no captured reason. A site whose program was not
 * captured gets no twin, and the report says: Ufx: no captured program.
 *
 * P1: the rectangle comes from the element itself. Each target is registered with the input bus, which measures it with
 * getBoundingClientRect() when the page scrolls or resizes, so u_domXY / u_domWH follow the element instead of replaying the
 * one moment the recording holds.
 */
const VERT = \`#version 300 es
in vec2 position;
uniform vec2 u_domXY;      // the element's left, top (CSS px)
uniform vec2 u_domWH;      // its width, height (CSS px)
uniform vec2 u_resolution; // the viewport (CSS px)
out vec2 v_uv;
void main() {
  v_uv = position;                          // 0..1 across the quad
  vec2 px = u_domXY + v_uv * u_domWH;       // the DOM rectangle, in px from the top-left
  gl_Position = vec4(px.x / u_resolution.x * 2.0 - 1.0, 1.0 - px.y / u_resolution.y * 2.0, 0.0, 1.0);
}\`;

function compile(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader | null {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    gl.deleteShader(s);
    return null;
  }
  return s;
}

export interface UfxTarget {
  /** the element the recorded rectangle was matched to */
  selector: string;
  /** the selector and the alternatives, tried in order */
  selectors?: string[];
  /** the recorded rectangle (left, top, w, h): the element sitting on it is followed when the kit page has no such selector */
  rect?: number[];
}

export default function UfxOverlay({
  targets = [{ selector: '.dea-section' }],
  fragment,
}: {
  /** the DOM elements that get a WebGL twin (a CSS selector each, as matched from the recording) */
  targets?: UfxTarget[];
  /** the site's own fragment shader, captured (it must read v_uv and write outColor); without it nothing is drawn */
  fragment?: string | null;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const opts = useRef({ targets, fragment });
  opts.current = { targets, fragment };
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    // no captured program, no twin: DEA does not write the site's shader for it
    const frag = opts.current.fragment;
    if (!frag || frag.indexOf('outColor') < 0) return;
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: false });
    if (!gl) return;
    const vs = compile(gl, gl.VERTEX_SHADER, VERT);
    const fs = compile(gl, gl.FRAGMENT_SHADER, frag);
    if (!vs || !fs) return;
    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    // two triangles, each vertex 0..1 across the quad: the unit quad the site's Ufx chunk scales to the DOM rect
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(program, 'position');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    // the uniforms DEA can set from the live DOM; the site's other uniforms keep their own values (it may not have these at all)
    const uXY = gl.getUniformLocation(program, 'u_domXY');
    const uWH = gl.getUniformLocation(program, 'u_domWH');
    const uRes = gl.getUniformLocation(program, 'u_resolution');
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    // P1: the bus owns the rectangles. One key per target; the first selector that finds an element is the one measured.
    const bus = getBus();
    const keys = opts.current.targets.map((_, i) => 'ufx-' + i);
    // one element per target, looked up once: the site's selector when the kit page carries it, otherwise the element that sits
    // on the recorded rectangle (a kit's markup is DEA's own, so the site's ids are usually not there)
    const found: Array<Element | null> = [];
    const resolve = (t: UfxTarget, i: number) => {
      const have = found[i];
      if (have && have.isConnected) return have;
      let el: Element | null = null;
      for (const s of [t.selector, ...(t.selectors ?? [])]) {
        el = document.querySelector(s);
        if (el) break;
      }
      if (!el && t.rect) el = bus.elementForRect(t.rect);
      found[i] = el;
      return el;
    };
    const offs = opts.current.targets.map((t, i) => bus.box(keys[i] as string, () => resolve(t, i)));

    // a lost context is prevented and said, never silently drawn over (Round 75, same rule as the runner)
    let alive = true;
    const onLost = (e: Event) => {
      e.preventDefault();
      alive = false;
      cancelAnimationFrame(raf);
      console.warn('[dea kit] Ufx overlay: WebGL context lost');
    };
    canvas.addEventListener('webglcontextlost', onLost);

    let raf = 0;
    const draw = () => {
      if (!alive) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = window.innerWidth;
      const h = window.innerHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(uRes, w, h);
      const s = bus.read();
      for (const key of keys) {
        const r = s.dom[key];
        if (!r || !r.live) continue;
        // testViewport: an off-screen twin is not drawn
        if (r.y + r.h < 0 || r.y > h || r.w < 2 || r.h < 2) continue;
        gl.uniform2f(uXY, r.x, r.y);
        gl.uniform2f(uWH, r.w, r.h);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      canvas.removeEventListener('webglcontextlost', onLost);
      for (const off of offs) off();
      gl.deleteProgram(program);
      gl.deleteBuffer(buffer);
    };
  }, []);

  // nothing captured for this layer: no canvas, no colour DEA made up
  if (!fragment || fragment.indexOf('outColor') < 0) return null;

  return (
    <canvas
      ref={ref}
      aria-hidden
      style={{
        position: 'fixed',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: 30,
      }}
    />
  );
}
`;
  }

  // P1: the section's timeline is driven by the bus's scroll, the same number the pane publishes and the runner reads, instead of
  // motion/react's own window listener (which a virtual page never moves).
  files['components/MotionSection.tsx'] = `'use client';

import { motion, useMotionValue, useTransform } from 'motion/react';
import { useEffect, type ReactNode } from 'react';
import { getBus } from '../runtime/bus';

type Keyframe = [number, number, number, number, number, number];

export default function MotionSection({
  children,
  keyframes,
  className,
  style,
}: {
  children: ReactNode;
  keyframes?: Keyframe[];
  className?: string;
  style?: React.CSSProperties;
}) {
  // the scroll the bus reads (native window scroll, or the pane's own): one number for the whole page
  const scrollY = useMotionValue(0);
  useEffect(() => {
    const bus = getBus();
    const read = () => scrollY.set(bus.read().scroll.y);
    read();
    return bus.subscribe(read);
  }, [scrollY]);
  const hasKf = Boolean(keyframes && keyframes.length >= 2);
  const inputRange = hasKf ? keyframes!.map((k) => k[0]) : [0, 1];
  const opacityRange = hasKf ? keyframes!.map((k) => k[5]) : [1, 1];
  const yRange = hasKf ? keyframes!.map((k) => k[2] - keyframes![0][2]) : [0, 0];

  const opacity = useTransform(scrollY, inputRange, opacityRange);
  const y = useTransform(scrollY, inputRange, yRange);

  return (
    <motion.div
      className={className}
      style={hasKf ? { ...style, opacity, y } : style}
      initial={hasKf ? undefined : { opacity: 0, y: 18 }}
      whileInView={hasKf ? undefined : { opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}
`;

  files['components/Scene.tsx'] = o.sceneClientSource.startsWith("'use client'") ? o.sceneClientSource : `'use client';\n\n${o.sceneClientSource}`;

  const sectionsJson = JSON.stringify(grouped?.sections ?? [], null, 2);
  files['components/PageContent.tsx'] = `'use client';

import MotionSection from './MotionSection';

interface LayoutItem {
  id: string;
  tag: string;
  text: string;
  html?: string;
  src?: string;
  kind: 'text' | 'img' | 'video' | 'svg' | 'shape';
  kf?: [number, number, number, number, number, number][];
  win?: [number, number];
  fixed?: boolean;
  xPct?: number;
  wPct?: number;
  y?: number;
  h?: number;
  fontSizeClamp?: string;
  style: Record<string, string>;
}

interface LayoutSection {
  id: string;
  role: 'header' | 'section';
  columns: number;
  yStart?: number;
  yEnd?: number;
  items: LayoutItem[];
}

const SECTIONS: LayoutSection[] = ${sectionsJson};

function renderItem(it: LayoutItem) {
  if (it.kind === 'img') {
    return <img key={it.id} src={it.src} alt="" loading="lazy" style={it.style} />;
  }
  if (it.kind === 'video') {
    return <video key={it.id} src={it.src} autoPlay muted loop playsInline style={it.style} />;
  }
  if (it.html) {
    const Tag = it.tag as keyof React.JSX.IntrinsicElements;
    return <Tag key={it.id} style={it.style} dangerouslySetInnerHTML={{ __html: it.html }} />;
  }
  const Tag = it.tag as keyof React.JSX.IntrinsicElements;
  return (
    <Tag key={it.id} style={it.style}>
      {it.text}
    </Tag>
  );
}

export default function PageContent() {
  if (!SECTIONS.length) {
    return (
      <main className="dea-shell">
        <section className="dea-section">
          <MotionSection>
            <h1 style={{ fontSize: 'var(--dea-hero-size, clamp(32px, 5vw, 72px))', margin: 0 }}>${o.heading}</h1>
          </MotionSection>
        </section>
      </main>
    );
  }

  return (
    <main className="dea-shell">
      {SECTIONS.map((sec) =>
        sec.role === 'header' ? (
          <header key={sec.id} className="dea-header">
            {sec.items.map((it) => renderItem(it))}
          </header>
        ) : (
          <section
            key={sec.id}
            className="dea-section"
            style={{ gridTemplateColumns: sec.columns > 1 ? \`repeat(auto-fit, minmax(260px, 1fr))\` : '1fr' }}
          >
            {sec.items.map((it) => (
              <MotionSection key={it.id} keyframes={it.kf}>
                {renderItem(it)}
              </MotionSection>
            ))}
          </section>
        ),
      )}
    </main>
  );
}
`;

  files['components/KitErrorBoundary.tsx'] = `'use client';

import { Component, type ReactNode } from 'react';

/**
 * DEA glue, not the site's code (Round 75, the Playback plan's chapter 10: never break the page).
 *
 * The scene is one layer of this kit; the text, the links, the wheel and the keyboard are the page. Before this boundary a
 * WebGL or runtime failure inside the scene took the whole page down with it. Now it takes the scene: the page keeps its
 * HTML, and this box shows the kit's own still when one was written (public/rebuild/poster.png), or the reason when not.
 *
 * Two things land here: an error thrown while the scene renders (React's own error boundary) and a kit that stopped its
 * render loop because every frame was failing (the runner dispatches \`dea-kit-fatal\`, which no error boundary sees).
 */
const POSTER = (process.env.NEXT_PUBLIC_BASE_PATH ?? '') + '/rebuild/poster.png';

interface Props {
  children: ReactNode;
  /** the still to show instead of the scene; a URL under public/ */
  poster?: string;
}

interface State {
  error: string | null;
}

export default class KitErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(e: unknown): State {
    return { error: e instanceof Error ? e.message : String(e) };
  }

  componentDidMount() {
    window.addEventListener('dea-kit-fatal', this.onFatal as EventListener);
    window.addEventListener('dea-kit-contextlost', this.onLost as EventListener);
    window.addEventListener('dea-kit-contextrestored', this.onRestored as EventListener);
  }

  componentWillUnmount() {
    window.removeEventListener('dea-kit-fatal', this.onFatal as EventListener);
    window.removeEventListener('dea-kit-contextlost', this.onLost as EventListener);
    window.removeEventListener('dea-kit-contextrestored', this.onRestored as EventListener);
  }

  onFatal = (e: Event) => {
    const d = (e as CustomEvent<{ message?: string }>).detail;
    this.setState({ error: (d && d.message) || 'the render loop stopped' });
  };

  onLost = () => {
    // a lost context is not the end (the runner rebuilds the graph when the browser gives it back): show the still, and
    // clear it again on dea-kit-contextrestored
    this.setState({ error: 'WebGL context lost: waiting for the browser to restore it' });
  };

  onRestored = () => {
    this.setState((s) => (s.error && s.error.indexOf('context lost') >= 0 ? { error: null } : s));
  };

  componentDidCatch(e: unknown) {
    this.setState({ error: e instanceof Error ? e.message : String(e) });
  }

  render() {
    if (!this.state.error) return this.props.children;
    const poster = this.props.poster ?? POSTER;
    return (
      <div
        role="alert"
        style={{ position: 'fixed', inset: 0, zIndex: 0, background: '#0b0b0c', display: 'grid', placeItems: 'center', overflow: 'hidden' }}
      >
        <img
          src={poster}
          alt=""
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.display = 'none';
          }}
        />
        <p
          style={{
            position: 'relative',
            margin: 0,
            padding: '12px 16px',
            maxWidth: '60ch',
            textAlign: 'center',
            font: '13px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace',
            color: '#9aa0a6',
          }}
        >
          The 3D scene stopped ({this.state.error}). The page still works.
        </p>
      </div>
    );
  }
}
`;

  // P1: the page scrolls natively unless --virtual-scroll asked otherwise; the pane publishes the scroll to the bus either way,
  // and its height prop is the measured page height (the spacer that keeps the kit's page as tall as the site's).
  const paneProps = `ratio={${ratio ?? 1}}${docHeight ? ` height={${Math.round(docHeight)}}` : ''}${virtualScroll ? ' virtual' : ''}`;
  const ufxTargets = domBoxes.length
    ? `[${domBoxes.map((b) => `{ selector: ${JSON.stringify(b.selector)}, selectors: ${JSON.stringify(b.selectors ?? [b.selector])}, rect: ${JSON.stringify(b.rect ?? null)} }`).join(', ')}]`
    : "['.dea-section', '.dea-header'].map((s) => ({ selector: s }))";
  files['app/layout.tsx'] = `import type { Metadata } from 'next';
import './globals.css';
import ScrollPane from '../components/ScrollPane';
${domSync ? "import UfxOverlay from '../components/UfxOverlay';" : ''}
export const metadata: Metadata = {
  title: ${JSON.stringify(`${o.title} (rebuilt with DEA)`)},
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {/* ${virtualScroll ? '--virtual-scroll: the content moves and the window does not' : 'native page scroll: the keyboard, anchors, find-in-page and the scrollbar all work'} */}
        <ScrollPane ${paneProps}>{children}</ScrollPane>${
          domSync
            ? `
        {/* the DOM-to-WebGL twins the site runs: the elements the recorded rectangles were matched to are drawn again as WebGL
            quads, each on its own live rectangle (P1). Without the site's captured program this draws nothing and the report
            says: Ufx: no captured program. */}
        <UfxOverlay targets={${ufxTargets}} />`
            : ''
        }
      </body>
    </html>
  );
}
`;

  files['app/page.tsx'] = `import Scene from '../components/Scene';
import PageContent from '../components/PageContent';
import KitErrorBoundary from '../components/KitErrorBoundary';

export default function HomePage() {
  return (
    <>
      {/* the scene can fail; the page cannot (Round 75): a WebGL or runtime error lands in the boundary, not on the H1 */}
      <KitErrorBoundary>
        <Scene />
      </KitErrorBoundary>
      <PageContent />
    </>
  );
}
`;

  return files;
}
