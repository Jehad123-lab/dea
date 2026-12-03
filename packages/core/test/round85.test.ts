import { describe, expect, it } from 'vitest';
import type { HeroLayout } from '../src/extract/generate.ts';
import { heroHtml, stageCss, stageRootCss, stageStyle } from '../src/extract/generate.ts';
import { type HoverState, hoverCss, hoverKeys, hoverSummary, mergeHover } from '../src/extract/hover.ts';

// Round 85: the CSS :hover states a site declares, mapped onto the kit's items and written as `[data-dea-k="…"]:hover`
// rules. The layout here is hand-written so the rules are checked in isolation; the reading itself (a real browser, a real
// pointer) is in hover.e2e.test.ts.

const layout = (hover?: HoverState[], opts: { page?: boolean } = {}): HeroLayout => {
  const items = {
    boxes: [
      {
        k: 'div:1>div:2>a:1',
        tag: 'span',
        text: "LET'S TALK",
        x: 100,
        y: 20,
        w: 120,
        h: 40,
        fontFamily: 'Inter',
        fontSize: 16,
        fontWeight: '500',
        letterSpacing: 'normal',
        lineHeight: '20px',
        color: 'rgb(255, 255, 255)',
        textTransform: 'none',
        textAlign: 'left',
        opacity: 1,
      },
    ],
    viewport: { width: 1440, height: 900 },
    background: '#000000',
    ...(hover ? { hover } : {}),
  } as HeroLayout;
  if (!opts.page) return items;
  return {
    ...items,
    page: {
      viewport: { width: 1440, height: 900 },
      documentHeight: 4000,
      extent: 3100,
      mechanism: 'native',
      ratio: null,
      wheelRatio: null,
      stops: [
        { y: 0, docHeight: 4000, boxes: 1, shapes: 0, graphics: 0, fresh: 1 },
        { y: 900, docHeight: 4000, boxes: 1, shapes: 0, graphics: 0, fresh: 0 },
      ],
      boxes: [{ ...items.boxes[0], y: 20 }],
      shapes: [],
      graphics: [],
      backgrounds: [],
      counts: { static: 1, fixed: 0, moving: 0 },
      limits: [],
    },
  };
};

const state = (over: Partial<HoverState> = {}): HoverState => ({
  k: 'div:1>div:2>a:1',
  sel: 'a.talk:hover',
  at: 'div:1>div:2>a:1',
  via: 'self',
  decls: { color: 'rgb(0, 0, 0)', 'background-color': 'rgb(255, 255, 255)' },
  from: 'declared',
  ...over,
});

describe('hoverKeys', () => {
  it('lists the keys of every item that has one, once', () => {
    const l = layout();
    l.shapes = [{ k: 'div:1>div:1', x: 0, y: 0, w: 10, h: 10, background: '#fff', gradient: null, border: null, radius: '0px', opacity: 1 }];
    l.shapes.push({ ...l.shapes[0] });
    expect(hoverKeys(l)).toEqual(['div:1>div:2>a:1', 'div:1>div:1']);
  });
});

describe('hoverCss', () => {
  it('writes a base rule with the pointer and transition, and a :hover rule with the site’s values as !important', () => {
    const css = hoverCss(layout([state({ transition: 'color 300ms ease 0s' })]));
    expect(css).toContain('@media (hover: hover) and (pointer: fine)');
    expect(css).toContain('[data-dea-k="div:1>div:2>a:1"] { pointer-events: auto; transition: color 300ms ease 0s !important; }');
    expect(css).toContain('[data-dea-k="div:1>div:2>a:1"]:hover { color: rgb(0, 0, 0) !important; background-color: rgb(255, 255, 255) !important }');
  });

  it('keeps the site’s cursor when it is not the default one', () => {
    expect(hoverCss(layout([state({ cursor: 'pointer' })]))).toContain('pointer-events: auto; cursor: pointer');
  });

  it('drops the properties a placed box must not change: layout, display, and the pointer plumbing', () => {
    const css = hoverCss(
      layout([
        state({
          decls: {
            color: 'red',
            width: '100%',
            height: '4px',
            left: '0px',
            display: 'none',
            position: 'absolute',
            cursor: 'pointer',
            content: '""',
            'pointer-events': 'none',
            transition: 'none',
          },
        }),
      ]),
    );
    expect(css).toContain('color: red !important');
    for (const p of ['width:', 'height:', 'left:', 'display:', 'position:', 'cursor:', 'content:', 'pointer-events: none', 'transition: none'])
      expect(css).not.toContain(` ${p}`);
  });

  it('leaves opacity alone on an element the scroll script drives, and keeps it elsewhere', () => {
    const l = layout([state({ decls: { opacity: '0.6' } })]);
    l.boxes[0] = {
      ...l.boxes[0],
      kf: [
        [0, 100, 20, 120, 40, 1],
        [900, 100, 20, 120, 40, 1],
      ],
    } as never;
    expect(hoverCss(l)).toBe('');
    expect(hoverCss(layout([state({ decls: { opacity: '0.6' } })]))).toContain('opacity: 0.6 !important');
  });

  it('says where each state came from, with the element’s own words when it has some', () => {
    const css = hoverCss(layout([state({ what: "LET'S TALK", decls: { color: 'red' } })]));
    expect(css).toContain("declared LET'S TALK");
    const measured = hoverCss(layout([state({ from: 'measured', decls: { scale: '1.05' }, what: 'MENU' })]));
    expect(measured).toContain('measured MENU');
  });

  it('writes nothing when no element answers the pointer', () => {
    expect(hoverCss(layout())).toBe('');
    expect(hoverCss(layout([state({ decls: {} })]))).toBe('');
  });

  it('escapes a quote in a key, so the selector stays valid', () => {
    const css = hoverCss(layout([state({ k: 'div:1>div:2>a:1' })]));
    expect(css).toContain('[data-dea-k="div:1>div:2>a:1"]');
  });

  it('reaches the kit’s HTML: the page layer and the first-screen hero both carry the rules', async () => {
    const { heroHtml } = await import('../src/extract/generate.ts');
    const html = heroHtml(layout([state({ decls: { color: 'red' } })]));
    expect(html).toContain('[data-dea-k="div:1>div:2>a:1"]:hover');
    expect(html).toContain('@media (hover: hover) and (pointer: fine)');
  });
});

describe('mergeHover', () => {
  it('lets a measured state add to, and win over, a declared one for the same element', () => {
    const merged = mergeHover(
      [state({ decls: { color: 'red' } })],
      [state({ from: 'measured', decls: { color: 'rgb(0, 0, 255)', transform: 'translateY(-2px)' }, what: 'MENU' })],
    );
    const measured = merged.filter((s) => s.k === 'div:1>div:2>a:1' && s.from === 'measured');
    expect(measured).toHaveLength(1);
    expect(measured[0].decls).toEqual({ color: 'rgb(0, 0, 255)', transform: 'translateY(-2px)' });
    expect(merged.filter((s) => s.from === 'declared')).toHaveLength(1);
  });

  it('keeps a declared state untouched when nothing was measured', () => {
    const only = [state()];
    expect(mergeHover(only, [])).toEqual(only);
  });
});

describe('hoverSummary', () => {
  it('counts elements and names a few, and says nothing at all when there are none', () => {
    expect(hoverSummary(undefined)).toBeNull();
    const s = hoverSummary([state({ what: "LET'S TALK" }), state({ k: 'div:1>div:3', from: 'measured', decls: { color: 'red' } })]);
    expect(s).toContain('2 element(s) answer the pointer');
    expect(s).toContain('1 measured with a real pointer');
    expect(s).toContain("LET'S TALK");
  });
});

describe('the stage a first screen is placed on', () => {
  it('keeps the recorded aspect: the window width, or the width that fits its height', () => {
    const l = layout();
    // 1440x900 -> 1.6
    const st = stageStyle(l);
    expect(st.width).toBe('var(--dea-w)');
    expect(st.height).toBe('var(--dea-h)');
    expect(st.left).toBe('calc((100vw - var(--dea-w)) / 2)');
    expect(stageRootCss(l)).toBe(':root { --dea-w: min(100vw, calc(100vh * 1.6)); --dea-h: calc(var(--dea-w) * 0.625); }');
  });

  it('writes the stage into the kit page, with the boxes and the type on the same two lengths', () => {
    const html = heroHtml(layout());
    expect(html).toContain('--dea-w: min(100vw, calc(100vh * 1.6))');
    expect(html).toContain('width: var(--dea-w)');
    // one factor for both axes and for the font: before Round 85 the type scaled with the width and the boxes with the height
    expect(html).toContain('left: calc(var(--dea-w) * ');
    expect(html).toContain('top: calc(var(--dea-h) * ');
    // no 10px floor on the stage: a floor bigger than the recorded line gap makes one line's words collide at phone widths
    expect(html).toContain('font-size: calc(var(--dea-h) * ');
    expect(html).not.toContain('font-size: max(10px, calc(var(--dea-h)');
    // the canvas sits on the same stage as the DOM
    expect(html).toContain('#scene { left: calc((100vw - var(--dea-w)) / 2) !important;');
  });

  it('keeps the reference size exact: the height multiplier is H/W and the width one is 1 at the size read', () => {
    const l = layout();
    const css = stageCss(l);
    expect(css).toContain('--dea-h');
    // a stage of a different recorded size says so
    const other = layout();
    other.viewport = { width: 1280, height: 720 };
    expect(stageRootCss(other)).toBe(':root { --dea-w: min(100vw, calc(100vh * 1.777778)); --dea-h: calc(var(--dea-w) * 0.5625); }');
  });
});
