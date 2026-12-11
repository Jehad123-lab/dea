// Phase 4 (Round 92): gen-next and gen-r3f — the two generators phase 4 names, writing the DOM, the CSS, the routes and the
// content as real files.
//
// gen-next: a Next.js App Router codebase — `app/` routes, `components/` grouped from the measured DOM, `content/` from the
// rendered pages, `styles/` from the captured stylesheets and the fonts' own licences, `dea/` for provenance and gaps.
// gen-r3f: the WebGL stage as React Three Fiber components — one component per shader module the kit generated (the site's own
// GLSL, the uniforms the run measured), driven by the kit's input bus, and one DOM quad component per measured selector the
// site's own code reads.
//
// Every file starts with the evidence it was written from. What a file cannot honestly carry (a route that did not answer, a
// font that may not travel without a stand-in, a selector no element carries) is left out and named in `dea/gaps.md` and
// `report/site.md`, never filled with a guess.

import { BUS_SOURCE } from '../../kit/bus.source.ts';
import type { ComponentNode, SitePlan } from './site.ts';

export interface SiteFiles {
  files: Record<string, string>;
  report: string;
  line: string;
}

const q = (s: string) => JSON.stringify(s);

const pascal = (s: string) =>
  s
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join('');

/** `shaders/p1-hero.js` → `P1HeroPlane`: the R3F component that draws one shader module. */
export const passComponentName = (file: string): string => {
  const stem = file
    .split('/')
    .pop()
    ?.replace(/\.(js|mjs|ts)$/, '')
    .replace(/[^\w]+/g, ' ');
  const name = pascal(stem ?? 'pass');
  return `${/^\d/.test(name) ? `P${name}` : name || 'Pass'}Plane`;
};

/** The tag and classes of a repeated sibling, from its signature (`li.card.card--wide`). */
function signatureParts(signature: string): { tag: string; classes: string } {
  const [tag, ...cls] = signature.split('.');
  return { tag: tag || 'div', classes: cls.join(' ') };
}

/**
 * The shape of one repeated item, written as a named interface.
 *
 * Without it TypeScript reads the emitted literal: an item list the capture measured empty is `never[]`, and so is a field of
 * an item that held nothing (`images: []`), which makes `item.images[0]` a `never` and fails TS2339 on `.src`. The interface is
 * the same shape the measurement has, so a build of a real site typechecks whether the site repeated 0 items or 40.
 */
function itemInterface(node: ComponentNode): { name: string; code: string } | null {
  if (!node.list) return null;
  const name = `${node.name}Item`;
  const code = `// @evidence choice: the repeated sibling’s shape is written once as \`${name}\`, so an item list (or an item’s field) the capture
// measured empty is still typed. Without it TypeScript infers \`never[]\` and the item’s own reads fail (TS2339).
interface ${name} {
  /** the repeated element’s own measured href, '' when it is not an anchor */
  href: string;
  texts: string[];
  links: Array<{ href: string; text: string }>;
  images: Array<{ src: string; alt: string }>;
}`;
  return { name, code };
}

/** One JSX element for a measured node: its own tag, id, classes, role and aria-label kept, its own text inside. */
function componentJsx(node: ComponentNode): { body: string; imports: string[] } {
  const lines: string[] = [];
  const attrs: string[] = [];
  if (node.id) attrs.push(`id={${q(node.id)}}`);
  if (node.classes.length) attrs.push(`className={${q(node.classes.join(' '))}}`);
  if (node.role) attrs.push(`role={${q(node.role)}}`);
  if (node.label) attrs.push(`aria-label={${q(node.label)}}`);
  // a generated control is never a form’s submit button: `type="button"` is written by construction (Biome useButtonType)
  let tag = node.tag;
  if (tag === 'button') attrs.push('type={"button"}');
  if (tag === 'a') {
    if (node.href) attrs.push(`href={${q(node.href)}}`);
    // an anchor with no measured href is not a link; the rebuild renders the control it is (a button), not a dead anchor
    else {
      tag = 'button';
      attrs.push('type={"button"}');
      lines.push('      {/* @evidence choice: the measured element was an <a> with no href (not a link), so it is written as a button */}');
    }
  }
  const open = `<${tag}${attrs.length ? ` ${attrs.join(' ')}` : ''}`;
  if (node.text) lines.push(`      {${q(node.text)}}`);

  if (node.list) {
    const { tag: itemTag, classes } = signatureParts(node.list.signature);
    lines.push(`      {/* @evidence measured: ${node.list.items.length} repeated ${node.list.signature} sibling(s) inside \`${node.selector}\` */}`);
    lines.push('      {items.map((item) => (');
    const key = `key={item.texts[0] ?? item.links[0]?.href ?? item.images[0]?.src ?? item.href}`;
    // the wrapper is the repeated element itself: an anchor keeps its own measured href, a button says it is not a submit,
    // and an anchor the capture measured with no href is written as a span — an anchor without an href is not a link
    const anchorsCarryHref = itemTag !== 'a' || node.list.items.every((it) => it.href);
    const wrapperTag = itemTag === 'a' && !anchorsCarryHref ? 'span' : itemTag;
    if (wrapperTag !== itemTag)
      lines.push(
        `        // @evidence choice: the repeated sibling is an <${itemTag}>, but the capture measured no href on ${node.list.items.filter((it) => !it.href).length} of them, so the wrapper is a <span> with the same class; each item’s own links stay inside`,
      );
    const wrapperAttrs = [`            ${key}`];
    if (wrapperTag === 'a') wrapperAttrs.push('href={item.href}');
    if (wrapperTag === 'button') wrapperAttrs.push('type="button"');
    if (classes) wrapperAttrs.push(`className={${q(classes)}}`);
    lines.push(`        <${wrapperTag} ${wrapperAttrs.join(' ').trim()}>`);
    lines.push('          {item.texts.map((t) => (');
    lines.push('            <p key={t}>{t}</p>');
    lines.push('          ))}');
    // when the wrapper took the item’s own href, that link is the wrapper: it is not written a second time inside it
    const links = wrapperTag === 'a' ? 'item.links.filter((l) => l.href !== item.href)' : 'item.links';
    lines.push(`          {${links}.map((l) => (`);
    lines.push('            <a key={l.href} href={l.href}>{l.text}</a>');
    lines.push('          ))}');
    lines.push('          {item.images.map((img) => (');
    lines.push('            // biome-ignore lint/performance/noImgElement: the capture measured the element and its text, not the file’s intrinsic size');
    lines.push('            <img key={img.src} src={img.src} alt={img.alt} />');
    lines.push('          ))}');
    lines.push(`        </${wrapperTag}>`);
    lines.push('      ))}');
  }
  for (const h of node.headings) {
    const headingTag = `h${Math.min(6, Math.max(1, h.level))}`;
    lines.push(`      <${headingTag}>{${q(h.text)}}</${headingTag}>`);
  }
  for (const p of node.paragraphs) lines.push(`      <p>{${q(p)}}</p>`);
  for (const l of node.links) {
    if (!l.text) continue;
    lines.push(`      <a href={${q(l.href)}}>{${q(l.text)}}</a>`);
  }
  for (const img of node.images) lines.push(`      <img src={${q(img.src)}} alt={${q(img.alt)}} />`);
  const imports: string[] = [];
  for (const child of node.children) {
    imports.push(child.name);
    lines.push(`      <${child.name} />`);
  }
  if (!lines.length) lines.push('      {/* the measured element had no text of its own and no child component */}');
  const body = `export default function ${node.name}() {\n  return (\n    ${open}>\n${lines.join('\n')}\n    </${tag}>\n  );\n}`;
  return { body, imports };
}

/** `components/<Name>.tsx` for every grouped component, and the list data a repeated structure needs. */
export function componentsFiles(plan: SitePlan): Record<string, string> {
  const files: Record<string, string> = {};
  for (const node of plan.components) {
    const { body, imports } = componentJsx(node);
    const head: string[] = [];
    head.push(`// @evidence measured: design/dom.json element ${node.index} \`${node.selector}\` at [${node.rect.join(', ')}]`);
    head.push(
      `// @evidence choice: the component’s name \`${node.name}\` and its boundary are an organisation choice; the element, its id, its classes and its text are the page’s own.`,
    );
    for (const name of imports) head.push(`import ${name} from './${name}';`);
    const item = itemInterface(node);
    if (item) head.push(item.code);
    if (node.list) {
      head.push(
        `// @evidence measured: ${node.list.items.length} repeated \`${node.list.signature}\` sibling(s) inside \`${node.selector}\`, their own text, links and images\nconst items: ${item?.name ?? 'unknown'}[] = ${JSON.stringify(node.list.items, null, 2)};`,
      );
    }
    files[`components/${node.name}.tsx`] = `${head.join('\n')}\n\n${body}\n`;
  }
  return files;
}

/** The route's page, rendering exactly what the captured content holds. */
function routePage(route: SitePlan['routes'][number]): string {
  const depth = route.file.split('/').length - 1;
  const up = '../'.repeat(depth);
  const L: string[] = [];
  L.push(`// @evidence measured: ${route.contentFile} (the route’s own page as it rendered: title, headings, paragraphs, images, links).`);
  L.push(`// @evidence choice: the route’s file path (\`${route.file}\`) mirrors the site’s URL \`${route.path}\`.`);
  L.push(`import content from '${up}${route.contentFile}';`);
  L.push('');
  L.push('// @evidence choice: the content file’s own shape, written as a type. A JSON import types an array it holds empty as `never[]`,');
  L.push('// so a page with no image, link or heading would read `.src` off `never`; this interface is what `content` is read through.');
  L.push('interface PageContent {');
  L.push('  title: string;');
  L.push('  description: string;');
  L.push('  headings: Array<{ level: number; text: string }>;');
  L.push('  paragraphs: string[];');
  L.push('  images: Array<{ src: string; alt: string }>;');
  L.push('  links: Array<{ href: string; text: string }>;');
  L.push('}');
  L.push('const page = content as PageContent;');
  L.push('');
  L.push('export const metadata = {');
  L.push('  title: page.title || undefined,');
  L.push('  description: page.description || undefined,');
  L.push('};');
  L.push('');
  L.push(`export default function ${route.name}Page() {`);
  L.push('  return (');
  L.push('  // @evidence choice: a captured heading at level 3 or deeper renders as <h3>, so the page’s own outline keeps its levels.');
  L.push('    <main>');
  // a key is the content's own value, never the array index: the page's heading, sentence, image or link is what a
  // re-render must follow (and `react/noArrayIndexKey` is a lint error in the generated project's own config)
  L.push(
    `      {page.headings.map((h) => (h.level >= 3 ? <h3 key={\`\${h.level}-\${h.text}\`}>{h.text}</h3> : <h2 key={\`\${h.level}-\${h.text}\`}>{h.text}</h2>))}`,
  );
  L.push('      {page.paragraphs.map((p) => (');
  L.push('        <p key={p}>{p}</p>');
  L.push('      ))}');
  L.push('      {page.images.map((img) => (');
  L.push(
    '        // biome-ignore lint/performance/noImgElement: the capture measured the element and its text, not the file’s intrinsic size, so next/image’s required width and height would be invented numbers',
  );
  L.push('        <img key={img.src} src={img.src} alt={img.alt} />');
  L.push('      ))}');
  L.push('      {page.links.map((l) => (');
  L.push('        <a key={l.href} href={l.href}>{l.text}</a>');
  L.push('      ))}');
  L.push('    </main>');
  L.push('  );');
  L.push('}');
  L.push('');
  return L.join('\n');
}

/** gen-next: `app/` (layout + one page per route), `components/`, `content/`, `styles/`, the site's package files. */
export function genNext(plan: SitePlan): Record<string, string> {
  const files: Record<string, string> = {};
  const roots = plan.components.filter((c) => !c.parent);
  const home = plan.routes.find((r) => r.path === '/');
  const imports = roots.map((r) => `import ${r.name} from '../components/${r.name}';`).join('\n');
  const hasStage = plan.gl.passes.length > 0;
  files['app/layout.tsx'] = `// @evidence measured: design/dom.json (the page’s own lang and title), the captured stylesheets, each font file’s own licence.
// @evidence choice: the Next.js App Router layout as the shell — the site’s own stack is what decides it (v5 chapter 3: same stack).
import type { ReactNode } from 'react';
import '../styles/site.css';
import '../styles/fonts.css';

export const metadata = {
  title: ${q(home?.title || plan.site)},
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
`;
  files['app/page.tsx'] = `// @evidence measured: design/dom.json (the home page’s own sections), content/home.json (its rendered content).
${hasStage ? "import Stage from '../gl/Stage';\n" : ''}${imports}
${roots.length ? '' : '// no landmark was measured on the home page: the page has no grouped section to render\n'}export default function HomePage() {
  return (
    <>
      ${hasStage ? '<Stage />' : ''}
      ${roots.map((r) => `<${r.name} />`).join('\n      ') || '<main />'}
    </>
  );
}
`;
  for (const route of plan.routes) {
    if (route.path === '/') continue;
    files[route.file] = routePage(route);
  }
  Object.assign(files, componentsFiles(plan));
  files['package.json'] = `${JSON.stringify(
    {
      name: 'dea-site',
      private: true,
      scripts: {
        dev: 'next dev',
        build: 'next build',
        start: 'next start',
        typecheck: 'tsc --noEmit',
        lint: 'biome check .',
      },
      dependencies: { next: '^15.0.0', react: '^19.0.0', 'react-dom': '^19.0.0', three: '^0.170.0', '@react-three/fiber': '^9.0.0' },
      devDependencies: { typescript: '^5.6.0', '@types/react': '^19.0.0', '@types/node': '^22.0.0', '@biomejs/biome': '^2.6.4' },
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
        plugins: [{ name: 'next' }],
        paths: { '@/*': ['./*'] },
      },
      include: ['next-env.d.ts', '**/*.ts', '**/*.tsx', '.next/types/**/*.ts'],
      exclude: ['node_modules'],
    },
    null,
    2,
  )}\n`;
  return files;
}

/**
 * gen-r3f: the WebGL stage as React Three Fiber components.
 *
 * One component per shader module the kit generated (`gl/passes/<Name>.tsx`), which is the site's own GLSL with the uniforms the
 * run measured, driven by the kit's one input bus; and one `DomQuad` per measured section selector the site's own code reads.
 * The stage is a Canvas. What it does not do — rewiring a multi-pass render-target chain (pass A → a target → pass B) into R3F
 * components — is named in `dea/gaps.md`, not faked.
 */
export function genR3f(plan: SitePlan): Record<string, string> {
  const files: Record<string, string> = {};
  files['runtime/bus.ts'] =
    `// @evidence glue: DEA’s input bus — the page’s own inputs (scrollY, innerWidth, the pointer, getBoundingClientRect) read by the browser; the scheduling and the shapes are DEA’s.
// @numbers: glue — the bus’s constants (0.5 as the pointer’s centre, 1000 ms per second, the 0.8/0.1 bar a box is matched at) are DEA’s wiring, not the site’s numbers.
// @size: glue — the one input bus every DEA kit ships byte for byte (scripts/build-kit-bus.mjs checks it), so it is one file by design.
${BUS_SOURCE}`;
  // the module the kit generated already lives at `shaders/<Name>.js`: keep its own path, do not nest it under `shaders/` again.
  // It is copied byte for byte, but the copy is a module of the *site's* codebase, so it carries the two declarations every
  // generated module carries: the evidence it was read from, and where its numbers come from. Without them the site's own GLSL
  // (a shader is all literals) failed L4's provenance and numbers rules on the first real site it was measured against, while
  // the module itself was honest — the kit's shader module is not L4-scored, the site's is.
  for (const p of plan.gl.passes) {
    const head = [
      `// @evidence src: \`${p.file}\` is the site’s own GLSL for \`${p.name}\`, the shader program the page compiled; the kit’s shader module carries that reading and this file is that module, unchanged.`,
      '// @numbers: src — a shader is its literals: they are the site’s own GLSL constants, carried unchanged from the shader source, not values DEA chose.',
    ].join('\n');
    files[p.file] = `${head}\n${p.code}`;
  }
  const names = plan.gl.passes.map((p) => ({ ...p, component: passComponentName(p.file) }));
  for (const p of names) {
    files[`gl/passes/${p.component}.tsx`] = `'use client';
// @evidence measured: \`${p.file}\` is the site’s own GLSL and the uniform values the run measured for \`${p.name}\`.
// @evidence glue: the clock, pointer, scroll and viewport come from the page’s one input bus (runtime/bus.ts), and this
// component’s boundary is DEA’s.
import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import { getBus } from '../../runtime/bus';
import { createMaterial, update } from '../../${p.file}';

export default function ${p.component}() {
  const material = useMemo(() => createMaterial(), []);
  useFrame(() => {
    const s = getBus().read();
    update(material, { time: s.time, scrollY: s.scroll.y, pointer: s.pointer, width: s.viewport.w, height: s.viewport.h });
  });
  // @evidence port: a 2×2 plane in three.js’s units covers the same clip space the site’s own quad does; 127 segments are the
  // kit’s point-cloud density for a points pass, not a measured count.
  return ${
    p.points
      ? '<points material={material}>\n      <planeGeometry args={[2, 2, 127, 127]} />\n    </points>'
      : '<mesh material={material}>\n      <planeGeometry args={[2, 2]} />\n    </mesh>'
  };
}
`;
  }
  const quadRows = plan.gl.quads
    .map((qq) => `  { selector: ${q(qq.selector)}, rect: [${qq.rect.join(', ')}] as [number, number, number, number] },`)
    .join('\n');
  files['gl/DomQuad.tsx'] = `'use client';
// @evidence measured: the rectangle of the element with this selector, read from design/dom.json.
// @evidence glue: the live rectangle is re-measured through the kit’s bus, so a quad follows its section as the page scrolls.
import { useEffect } from 'react';
import { getBus } from '../runtime/bus';

export default function DomQuad({ selector, rect }: { selector: string; rect: [number, number, number, number] }) {
  useEffect(() => getBus().box(selector, selector), [selector]);
  const [, , w, h] = rect;
  return <mesh visible={false} name={\`dom:\${selector}\`} userData={{ domSelector: selector, measuredWidth: w, measuredHeight: h }} />;
}
`;
  files['gl/Stage.tsx'] = `'use client';
// @evidence measured: the shader modules the kit generated (the site’s own GLSL, its measured uniforms) and the DOM rectangles
// of the sections the site’s own code reads.
// @evidence glue: the Canvas, the bus and the component boundaries are DEA’s; no shader and no uniform value is DEA’s.
import { Canvas } from '@react-three/fiber';
import DomQuad from './DomQuad';
${names.map((p) => `import ${p.component} from './passes/${p.component}';`).join('\n')}

const QUADS: Array<{ selector: string; rect: [number, number, number, number] }> = [
${quadRows || '  // no measured section selector is read by the site’s own code'}
];

export default function Stage() {
  return (
    // @evidence choice: the R3F camera — a clip-space quad needs no perspective, and three’s Canvas needs a camera: it sits at z=3 with a 45° field, which the emitted quad ignores.
    <Canvas camera={{ position: [0, 0, 3], fov: 45 }} style={{ position: 'fixed', inset: 0, zIndex: 0, pointerEvents: 'none' }}>
${names.map((p) => `      <${p.component} key={${q(p.file)}} />`).join('\n') || '      {/* no shader module was generated for this site */}'}
      {QUADS.map((qq) => (
        <DomQuad key={qq.selector} selector={qq.selector} rect={qq.rect} />
      ))}
    </Canvas>
  );
}
`;
  return files;
}

const cell = (s: string | null | undefined) => (s ?? '—').replace(/\|/g, '\\|').slice(0, 120);

/** `report/site.md`: what Phase 4 measured, what it wrote, and every gap by name. */
export function sitePlanMd(plan: SitePlan): string {
  const L: string[] = [];
  L.push('# The site (Phase 4)');
  L.push('');
  L.push(
    `The rebuild’s own codebase, written from what the design run measured on ${plan.site}: ${plan.styles.length} stylesheet${plan.styles.length === 1 ? '' : 's'} re-emitted with lightningcss, ${plan.components.length} component${plan.components.length === 1 ? '' : 's'} grouped from the page’s DOM, ${plan.routes.length} route${plan.routes.length === 1 ? '' : 's'} with ${plan.routes.filter((r) => r.captured).length} captured page content, and ${plan.fonts.length} font${plan.fonts.length === 1 ? '' : 's'} read against their own licence bits. It is written under \`site/\`: the kit at the run’s root is the scored app, and this is the codebase phase 4 builds beside it.`,
  );
  L.push('');
  L.push('## Stylesheets');
  L.push('');
  if (!plan.styles.length) L.push('None: the design run captured no stylesheet text, so the rebuild has no rule of its own.');
  else {
    L.push('| sheet | bytes | re-emitted | output bytes | files | warnings |');
    L.push('| --- | --- | --- | --- | --- | --- |');
    for (const s of plan.styles)
      L.push(
        `| \`${cell(s.url)}\` | ${s.bytes} | ${s.reemitted ? '✔ lightningcss' : `kept as captured (${cell(s.error)})`} | ${s.outBytes} | ${s.files.length} | ${s.warnings.length ? cell(s.warnings.slice(0, 2).join('; ')) : '—'} |`,
      );
    L.push('');
    L.push(
      'Each sheet is written to `site/styles/sheets/` and imported from `site/styles/site.css` in the order the page declared them, so the cascade is the site’s. A re-emitted sheet over the 400-line limit is split at its own top-level rule boundaries into `<sheet>-01.css`, `-02.css`, … (every rule kept whole and in order, imported in that order); a rule that alone is longer than a file is kept whole and declares `@size: measured` in its header.',
    );
  }
  L.push('');
  L.push('## Components');
  L.push('');
  if (!plan.dom) L.push('No DOM outline was captured.');
  else if (!plan.components.length) L.push('No landmark was measured, so no component was grouped.');
  else {
    L.push(
      `${plan.dom.elements} measured element${plan.dom.elements === 1 ? '' : 's'}, ${plan.dom.sections} of them landmarks${plan.dom.truncated ? ' (the outline was truncated at the reader’s cap)' : ''}. A component’s boundary is a measured landmark; its name is an organisation choice.`,
    );
    L.push('');
    L.push('| component | selector | rect (x, y, w, h) | children | list |');
    L.push('| --- | --- | --- | --- | --- |');
    for (const c of plan.components)
      L.push(
        `| \`${c.name}\` | \`${cell(c.selector)}\` | [${c.rect.join(', ')}] | ${c.children.length ? c.children.map((x) => `\`${x.name}\``).join(', ') : '—'} | ${c.list ? `${c.list.items.length} × \`${c.list.signature}\`` : '—'} |`,
      );
  }
  L.push('');
  L.push('## Routes and content');
  L.push('');
  if (!plan.routeList) L.push('No route list was captured.');
  else {
    L.push(
      `The site’s own links and, where the page carried one, its framework’s route record gave ${plan.routeList.measured} route${plan.routeList.measured === 1 ? '' : 's'}; ${plan.routeList.written} were written and ${plan.routeList.captured} answered for their content.`,
    );
    L.push('');
    L.push('| path | file | content | source | characters of text |');
    L.push('| --- | --- | --- | --- | --- |');
    for (const r of plan.routes)
      L.push(
        `| \`${cell(r.path)}\` | \`${r.file}\` | ${r.captured ? '✔ captured' : `gap${r.error ? ` (${cell(r.error)})` : ''}`} | ${r.source} | ${r.textChars} |`,
      );
    for (const l of plan.routeList.limits) L.push(`\n- ${l}`);
  }
  L.push('');
  L.push('## Fonts');
  L.push('');
  if (!plan.fonts.length) L.push('No font file was captured.');
  for (const f of plan.fonts) {
    L.push(`- **${f.family} ${f.weight} ${f.style}** (\`${f.file}\`) — **${f.verdict}**: ${f.licence.reason}`);
    if (f.metrics.unitsPerEm)
      L.push(
        `  - measured: ${f.metrics.glyphs} glyphs, unitsPerEm ${f.metrics.unitsPerEm}, average advance ${(f.metrics.avgAdvance * 100).toFixed(2)}% of an em (${f.metrics.sampleCovered} characters covered), cap height ${f.metrics.capHeight ?? 'not in the font'}`,
      );
    if (f.metrics.error) L.push(`  - not measured: ${f.metrics.error}`);
    if (f.swap)
      L.push(
        `  - standing in: **${f.swap.family}** (\`${f.swap.file}\`) under the same family name — size-adjust ${f.swap.match.sizeAdjust}%, ascent-override ${f.swap.match.ascentOverride}%, descent-override ${f.swap.match.descentOverride}%, line-gap-override ${f.swap.match.lineGapOverride}% (the sample sets ${(f.swap.match.widthDelta * 100).toFixed(1)}% ${f.swap.match.widthDelta > 0 ? 'wider' : 'narrower'} before the correction)`,
      );
  }
  L.push('');
  L.push('## DOM wiring: the selectors the site’s own code reads');
  L.push('');
  if (!plan.wiring.length)
    L.push('The site’s translated code (Phase D’s layer) reads no DOM selector in this run, so the rebuilt page has no selector to satisfy.');
  else {
    L.push('| selector | component that carries it | read by | matched |');
    L.push('| --- | --- | --- | --- |');
    for (const w of plan.wiring)
      L.push(`| \`${cell(w.selector)}\` | ${w.component ? `\`${w.component}\`` : '—'} | ${w.readBy} | ${w.matched ? '✔' : '**no element**'} |`);
    L.push('');
    L.push(
      'A matched row means the rebuilt page gives the site’s own code the element it measures (`#home-goal` is the `HomeGoal` section); a row with no element is a gap the layer would meet as a `null`.',
    );
  }
  L.push('');
  L.push('## Gaps');
  L.push('');
  if (!plan.gaps.length) L.push('None: every measured stylesheet, component, route and font was written.');
  for (const g of plan.gaps) L.push(`- ${g}`);
  L.push('');
  return L.join('\n');
}

/** Everything Phase 4 writes for this site: the analysis files, gen-next and gen-r3f. */
export function siteFiles(plan: SitePlan): SiteFiles {
  const files: Record<string, string> = { ...plan.files };
  if (plan.target === 'next' || plan.target === 'react') {
    Object.assign(files, genNext(plan));
    Object.assign(files, genR3f(plan));
  }
  const prefix: Record<string, string> = {};
  for (const [f, code] of Object.entries(files)) prefix[`site/${f}`] = code;
  return { files: prefix, report: sitePlanMd(plan), line: plan.line };
}
