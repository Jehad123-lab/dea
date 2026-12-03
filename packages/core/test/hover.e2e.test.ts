import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { launchBrowser } from '../src/browser/open.ts';
import type { HeroLayout } from '../src/extract/generate.ts';
import { HOVER_READ, type HoverState, hoverCss, hoverKeys, probeHoverStates } from '../src/extract/hover.ts';
import { LAYOUT_READ, serveDir } from '../src/extract/preview.ts';

// A page written for this test (nothing from any site): one link whose state is a stylesheet rule, one button whose state a
// script turns on, and one plain paragraph that must not change. The read walks the real stylesheet rules onto the layout's
// keys, and the pointer test proves them by moving the browser's own pointer.
const PAGE = `<!doctype html><html><head><meta charset="utf-8"><style>
  body { margin: 0; background: #111; font: 16px/1.4 Inter, sans-serif; color: #eee; }
  .talk { display: inline-block; padding: 10px 18px; margin: 40px; border-radius: 999px; background: #222; color: #fff; text-decoration: none; transition: color 200ms ease, background-color 200ms ease; }
  .talk:hover { color: #000; background-color: #fff; }
  .menu { display: inline-block; padding: 10px 18px; margin: 40px; border-radius: 999px; border: 1px solid #555; background: transparent; color: #eee; }
  .menu.open { transform: scale(1.1); border-color: #fff; }
  p { margin: 40px; }
</style></head><body>
  <a class="talk" href="#talk">LET'S TALK</a>
  <button class="menu" type="button">MENU</button>
  <p>We create 3D visual storytelling</p>
  <script>
    const menu = document.querySelector('.menu');
    menu.addEventListener('mouseenter', () => menu.classList.add('open'));
    menu.addEventListener('mouseleave', () => menu.classList.remove('open'));
  </script>
</body></html>`;

describe.skipIf(!process.env.DEA_E2E)(':hover read and pointer test (real browser)', () => {
  let dir = '';
  let server: { url: string; close: () => Promise<void> } | null = null;
  let browser: Awaited<ReturnType<typeof launchBrowser>>['browser'] | null = null;

  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'dea-hover-'));
    await writeFile(join(dir, 'page.html'), PAGE);
    server = await serveDir(dir);
    browser = (await launchBrowser('chromium', true)).browser;
  });

  afterAll(async () => {
    await server?.close();
    await browser?.close();
    if (dir) await rm(dir, { recursive: true, force: true });
  });

  it('reads the stylesheet’s :hover rule onto the link’s key, with its transition, and leaves the paragraph alone', async () => {
    const page = await browser?.newPage();
    if (!page || !server) throw new Error('no browser');
    await page.goto(`${server.url}/page.html`, { waitUntil: 'load' });
    const layout = (await page.evaluate(LAYOUT_READ(null))) as unknown as HeroLayout;
    const read = (await page.evaluate(HOVER_READ(hoverKeys(layout)))) as { states: HoverState[]; rules: number; sheets: number };
    expect(read.rules).toBeGreaterThanOrEqual(1);
    expect(read.sheets).toBeGreaterThanOrEqual(1);
    const talk = layout.boxes.find((b) => b.text.includes("LET'S TALK"));
    expect(talk?.k).toBeTruthy();
    const state = read.states.find((s) => s.k === talk?.k);
    // the rule sits on the link itself, and the layout recorded the link's own text block
    expect(state?.decls).toMatchObject({ color: 'rgb(0, 0, 0)', 'background-color': 'rgb(255, 255, 255)' });
    expect(state?.from).toBe('declared');
    expect(state?.transition).toMatch(/color (200ms|0\.2s)/);
    // the paragraph has no hover rule: nothing is attached to it
    const para = layout.boxes.find((b) => b.text.startsWith('We create'));
    expect(read.states.some((s) => s.k === para?.k)).toBe(false);
    await page.close();
  });

  it('proves the rule with a real pointer, and catches the state a script turns on', async () => {
    const page = await browser?.newPage();
    if (!page || !server) throw new Error('no browser');
    await page.goto(`${server.url}/page.html`, { waitUntil: 'load' });
    const layout = (await page.evaluate(LAYOUT_READ(null))) as unknown as HeroLayout;
    const read = (await page.evaluate(HOVER_READ(hoverKeys(layout)))) as { states: HoverState[] };
    layout.hover = read.states;
    const m = await probeHoverStates(page, layout, { budgetMs: 20_000, max: 4, settleMs: 80 });
    // a hover that fades is read once it has arrived (the link's own 200 ms transition), and dropped if it does not revert
    expect(m.tried).toBeGreaterThanOrEqual(2);
    const talk = m.states.find((s) => s.what?.includes("LET'S TALK"));
    expect(talk?.from).toBe('measured');
    // the computed colour the browser reports after the pointer arrives, not the stylesheet's own words
    expect(talk?.decls.color).toBe('rgb(0, 0, 0)');
    // the button's change is turned on by a script: only the pointer finds it
    const menu = m.states.find((s) => s.what?.includes('MENU'));
    expect(menu?.from).toBe('measured');
    expect(menu?.decls.transform).toContain('matrix');
    await page.close();
  });

  it('writes both states into the kit’s CSS, and the kit’s page answers the pointer', async () => {
    const page = await browser?.newPage();
    if (!page || !server) throw new Error('no browser');
    await page.goto(`${server.url}/page.html`, { waitUntil: 'load' });
    const layout = (await page.evaluate(LAYOUT_READ(null))) as unknown as HeroLayout;
    const read = (await page.evaluate(HOVER_READ(hoverKeys(layout)))) as { states: HoverState[] };
    layout.hover = read.states;
    const css = hoverCss(layout);
    expect(css).toContain('@media (hover: hover) and (pointer: fine)');
    const talk = layout.boxes.find((b) => b.text.includes("LET'S TALK"));
    expect(css).toContain(`[data-dea-k="${talk?.k}"]:hover`);
    // the fragment is a kit page in miniature: the same rule, the same box, and a real pointer over it
    const kit = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:#111}${css}</style></head>
<body><span data-dea-k="${talk?.k}" style="position:absolute;left:40px;top:40px;width:120px;height:40px;color:#fff;background:#222">LET'S TALK</span></body></html>`;
    await writeFile(join(dir, 'kit.html'), kit);
    await page.goto(`${server.url}/kit.html`, { waitUntil: 'load' });
    const before = (await page.evaluate(
      `(() => { const el = document.querySelector('[data-dea-k]'); const cs = getComputedStyle(el); return [cs.color, cs.backgroundColor, cs.pointerEvents]; })()`,
    )) as string[];
    expect(before[2]).toBe('auto');
    await page.mouse.move(100, 60);
    // the kit carries the site's 200 ms fade, so the colour is read once the transition is itself over
    await page.waitForTimeout(400);
    const after = (await page.evaluate(
      `(() => { const el = document.querySelector('[data-dea-k]'); const cs = getComputedStyle(el); return [cs.color, cs.backgroundColor]; })()`,
    )) as string[];
    expect(after[0]).toBe('rgb(0, 0, 0)');
    expect(after[1]).toBe('rgb(255, 255, 255)');
    await page.close();
  });
});
