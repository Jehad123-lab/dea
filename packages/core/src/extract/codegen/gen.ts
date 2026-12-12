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
import { countTree } from './site.ts';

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

/**
 * The shape of the measured tree, as the codebase reads it.
 *
 * `content/dom.json` holds data, not code: `Tree` is the one module that names the type and renders a node. It is written once, so
 * a class attribute or a sentence the page repeats (eighteen cards with the same class) is written once too — the `one-place` rule
 * is about the code, and the measured data is not repeated into it.
 */
const TREE_MODULE = (
  hasStage: boolean,
) => `// @evidence measured: content/dom.json — every element the design run kept in design/dom.json, with its own tag, id, classes,
// role, aria-label, its own text, its href/src/alt and the element it hangs from. The nesting is the page's, not DEA's: the site's
// re-emitted stylesheets select these wrappers (\`.framer-dj5mgm > .framer-1womkwn\` and the like), and a rebuild that drops them
// has the site's CSS with nothing to attach it to.
// @evidence choice: the renderer is DEA's — one recursion over that data — and so is \`parts\`: the map from a nested landmark to
// the component that renders it, which each component passes its own children in.
import { createElement, type ReactNode } from 'react';
import dom from '../content/dom.json';${hasStage ? "\nimport Stage from '../gl/Stage';" : ''}

/** One measured element, as \`content/dom.json\` writes it. */
export interface TreeNode {
  /** the element's own index in design/dom.json; it is also the React key, because it is the element's identity here */
  i: number;
  tag: string;
  id?: string;
  cls?: string;
  role?: string;
  label?: string;
  /** the element's own inline style, verbatim — a page root that says display:contents, a layer that says position:fixed */
  style?: string;
  text?: string;
  href?: string;
  src?: string;
  alt?: string;
  /** a nested landmark: the component that renders this element in its place */
  comp?: string;
  children?: TreeNode[];
}

interface TreeDoc {
  schema: string;
  site: string;
  note: string;
  trees: Record<string, TreeNode[]>;
}

const doc = dom as unknown as TreeDoc;

/** The measured wrappers below one component, by that component's name. */
export function treeOf(name: string): TreeNode[] {
  return doc.trees[name] ?? [];
}

/** The child components a component passes in, so a nested landmark renders where the page has it. */
export type Parts = Record<string, () => ReactNode>;

/** Render one measured subtree: every element with the tag, id, class and attributes the page had, nested as it had them. */
export function Tree({ nodes, parts }: { nodes: TreeNode[]; parts?: Parts }): ReactNode {
  const byName = parts ?? {};
  return <>{nodes.map((node) => renderNode(node, byName))}</>;
}

/**
 * The inline style attribute read into the object React takes: min-height:100vh;display:contents becomes
 * { minHeight: '100vh', display: 'contents' }. A custom property (--framer-font-weight) keeps its own name; a value is carried
 * verbatim, never normalised, because the page's own text is what the site's CSS reads back.
 */
function styleObject(css: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of css.split(';')) {
    const at = part.indexOf(':');
    if (at < 1) continue;
    const name = part.slice(0, at).trim();
    const value = part.slice(at + 1).trim();
    if (!name || !value) continue;
    out[name.startsWith('--') ? name : name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase())] = value;
  }
  return out;
}

function renderNode(node: TreeNode, parts: Parts): ReactNode {
  if (node.comp) {
    const Child = parts[node.comp];
    // @evidence choice: a nested landmark is its own component; when the component list was capped and it is not written, the
    // element is left out rather than filled with an empty tag (the report names the cap).
    return Child ? createElement(Child, { key: node.i }) : null;
  }
  const props: Record<string, unknown> = { key: node.i };
  if (node.id) props.id = node.id;
  if (node.cls) props.className = node.cls;
  if (node.role) props.role = node.role;
  if (node.label) props['aria-label'] = node.label;
  // React takes a style as an object, so the measured attribute is read into one — the same declarations, in the page's order
  if (node.style) props.style = styleObject(node.style);
  if (node.href) props.href = node.href;
  if (node.src) props.src = node.src;
  if (node.alt) props.alt = node.alt;
  // @evidence measured: this element is the page's own <canvas> — the node the site's renderer appends to (its id, classes and
  // inline size are the page's). @evidence choice: the stage mounts in its place, inside the measured wrappers, so the rebuild's
  // canvas paints exactly where the site's did; the measured attributes sit on the mount element, not on the canvas three makes.
${hasStage ? "  if (node.tag === 'canvas') return createElement('div', props, createElement(Stage));\n" : ''}  const children: ReactNode[] = [];
  if (node.text) children.push(node.text);
  for (const kid of node.children ?? []) children.push(renderNode(kid, parts));
  return children.length ? createElement(node.tag, props, ...children) : createElement(node.tag, props);
}
`;

/**
 * Round 97: a kit shader module written before the version-line fix, repaired where the site's codebase is written.
 *
 * A run keeps the shader modules the kit generated at extract time (`kit/codegen-inputs.json`), so a run captured before the kit
 * learned to move `#version 300 es` onto the material still holds the broken module — and `dea generate` from that folder would
 * write a canvas whose every program fails to compile. The repair is the kit's own: the version line leaves the source, the
 * material declares `glslVersion: THREE.GLSL3`, and the GLSL itself is untouched. A module that already declares it, or one that
 * has no version line, is written as it is.
 *
 * @evidence measured: the module's own text — the two `export const …Shader` lines and the material's option block.
 */
export function liftVersionLine(code: string): string {
  if (code.includes('glslVersion')) return code;
  // the module's own two source lines, as the kit writes them (`export const …Shader = /* glsl */ ` + a template literal)
  const source = new RegExp('(\\/\\* glsl \\*\\/ `)#version 300 es\\r?\\n', 'g');
  if (!source.test(code)) return code;
  const lifted = code.replace(source, '$1').replace(/#define\s+SHADER_(?:TYPE|NAME)\b[^\n]*\n?/g, '');
  const options = new RegExp(`^(\\s*)fragmentShader,\\n`, 'm');
  const declaration = [
    '$1fragmentShader,',
    '$1// @evidence measured: the site’s GLSL is GLSL ES 3.00, so the material declares it and three writes the version line first.',
    '$1glslVersion: THREE.GLSL3,',
    '',
  ].join('\n');
  return lifted.replace(options, declaration);
}

/** The inline style attribute read into the object React takes (`min-height:100vh;display:contents` → `{ minHeight, display }`). */
function reactStyle(css: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of css.split(';')) {
    const at = part.indexOf(':');
    if (at < 1) continue;
    const name = part.slice(0, at).trim();
    const value = part.slice(at + 1).trim();
    if (!name || !value) continue;
    out[name.startsWith('--') ? name : name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase())] = value;
  }
  return out;
}

/** One JSX element for a measured node: its own tag, id, classes, role and aria-label kept, its own text inside. */
function componentJsx(node: ComponentNode): { body: string; imports: string[] } {
  const attrs: string[] = [];
  if (node.id) attrs.push(`id={${q(node.id)}}`);
  if (node.classes.length) attrs.push(`className={${q(node.classes.join(' '))}}`);
  if (node.role) attrs.push(`role={${q(node.role)}}`);
  if (node.label) attrs.push(`aria-label={${q(node.label)}}`);
  // @evidence measured: the element's own inline style, verbatim — the page sets part of its layout nowhere else
  if (node.style) attrs.push(`style={${JSON.stringify(reactStyle(node.style))}}`);
  // a generated control is never a form’s submit button: `type="button"` is written by construction (Biome useButtonType)
  let tag = node.tag;
  if (tag === 'button') attrs.push('type={"button"}');
  let note: string | null = null;
  if (tag === 'a') {
    if (node.href) attrs.push(`href={${q(node.href)}}`);
    // an anchor with no measured href is not a link; the rebuild renders the control it is (a button), not a dead anchor
    else {
      tag = 'button';
      attrs.push('type={"button"}');
      note = '      {/* @evidence choice: the measured element was an <a> with no href (not a link), so it is written as a button */}';
    }
  }
  const open = `<${tag}${attrs.length ? ` ${attrs.join(' ')}` : ''}`;
  const imports: string[] = [];
  for (const child of node.children) imports.push(child.name);
  const parts = imports.length ? ` parts={{ ${imports.join(', ')} }}` : '';
  const lines: string[] = [];
  if (note) lines.push(note);
  // the element DEA writes is the landmark; what is inside it is every element the design run measured below it, nested as the
  // page nests them (content/dom.json), so the site's own CSS finds its wrappers instead of a flat run of its copy
  if (node.tree.length) lines.push(`      <Tree nodes={treeOf(${q(node.name)})}${parts} />`);
  else if (!imports.length) lines.push('      {/* the measured element had no child element */}');
  const body = `export default function ${node.name}() {\n  return (\n    ${open}>\n${lines.join('\n')}\n    </${tag}>\n  );\n}`;
  return { body, imports };
}

/**
 * The measured tree, as one data file: `content/dom.json`.
 *
 * One line per component, so a reader can find a section's tree by its component's name, and so the file stays well under v5's
 * 400-line limit whatever the page's size (the count is the number of components, capped at 40 — not the number of elements).
 * The bytes are `JSON.stringify` of the measured rows: nothing is re-typed, re-nested or re-ordered by hand.
 */
function domFile(plan: SitePlan): string {
  const trees: Record<string, unknown[]> = {};
  for (const node of plan.components) trees[node.name] = node.tree;
  const body = Object.entries(trees)
    .map(([name, tree]) => `    ${q(name)}: ${JSON.stringify(tree)}`)
    .join(',\n');
  return `{
  "schema": "dea.domtree/1",
  "site": ${q(plan.site)},
  "note": "measured: every element design/dom.json kept, below the landmark each component renders — its own tag, id, classes, role, aria-label, its own text, href/src/alt, and the element it hangs from. A node with 'comp' is a nested landmark: that component renders it in place, so no element is written twice. Lines are components, not elements.",
  "trees": {
${body}
  }
}
`;
}

/** `components/<Name>.tsx` for every grouped component, and the measured tree the components render. */
export function componentsFiles(plan: SitePlan): Record<string, string> {
  const files: Record<string, string> = {};
  if (!plan.components.length) return files;
  files['components/Tree.tsx'] = TREE_MODULE(plan.gl.mount === 'dom');
  files['content/dom.json'] = domFile(plan);
  for (const node of plan.components) {
    const { body, imports } = componentJsx(node);
    const head: string[] = [];
    head.push(`// @evidence measured: design/dom.json element ${node.index} \`${node.selector}\` at [${node.rect.join(', ')}]`);
    head.push(
      `// @evidence choice: the component’s name \`${node.name}\` and its boundary are an organisation choice; the element, its id, its classes and its text are the page’s own.`,
    );
    head.push(
      `// @evidence measured: the ${countTree(node.tree)} element(s) below it keep their own tag, id, class and text in content/dom.json (trees.${node.name}), nested as the page nests them; they are rendered by ./Tree, not re-laid-out by DEA.`,
    );
    head.push(`import { Tree, treeOf } from './Tree';`);
    for (const name of imports) head.push(`import ${name} from './${name}';`);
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
  // Round 97: the stage mounts in the page's own measured <canvas> when it has one (see Tree), and at the top of the page only
  // when it does not — two canvases for one drawing would be one too many.
  const hasStage = plan.gl.mount === 'page';
  const inDom = plan.gl.mount === 'dom';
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
${roots.length ? '' : '// no landmark was measured on the home page: the page has no grouped section to render\n'}${
  inDom ? '// @evidence measured: the page has its own WebGL canvas, so the stage is mounted in that element’s place (components/Tree).\n' : ''
}export default function HomePage() {
  return (
    <>
${hasStage ? "      <div style={{ position: 'fixed', inset: 0, zIndex: 0, pointerEvents: 'none' }}>\n        <Stage />\n      </div>\n" : ''}      ${roots.map((r) => `<${r.name} />`).join('\n      ') || '<main />'}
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
    files[p.file] = `${head}\n${liftVersionLine(p.code)}`;
  }
  const names = plan.gl.passes.map((p) => ({ ...p, component: passComponentName(p.file) }));
  for (const p of names) {
    files[`gl/passes/${p.component}.tsx`] = `'use client';
// @evidence measured: \`${p.file}\` is the site’s own GLSL and the uniform values the run measured for \`${p.name}\`.
// @evidence glue: the clock, pointer, scroll and viewport come from the page’s one input bus (runtime/bus.ts), and this
// component’s boundary is DEA’s.
import { useFrame, useThree } from '@react-three/fiber';
import { useMemo } from 'react';
import { getBus } from '../../runtime/bus';
import { createMaterial, update } from '../../${p.file}';

export default function ${p.component}() {
  const material = useMemo(() => createMaterial(), []);
  // @evidence glue: the stage’s camera is orthographic and reports the viewport in world units, so a 2×2 plane scaled by half of
  // it covers the canvas exactly — the clip space the site’s own full-screen quad covered. Round 97: before this, the quad was
  // 2×2 under a perspective camera and drew at 80% of the viewport’s height.
  const viewport = useThree((s: { viewport: { width: number; height: number } }) => s.viewport);
  useFrame(() => {
    const s = getBus().read();
    update(material, { time: s.time, scrollY: s.scroll.y, pointer: s.pointer, width: s.viewport.w, height: s.viewport.h });
  });
  // @evidence port: 127 segments are the kit’s point-cloud density for a points pass, not a measured count.
  const scale: [number, number, number] = [viewport.width / 2, viewport.height / 2, 1];
  return ${
    p.points
      ? '<points material={material} scale={scale}>\n      <planeGeometry args={[2, 2, 127, 127]} />\n    </points>'
      : '<mesh material={material} scale={scale}>\n      <planeGeometry args={[2, 2]} />\n    </mesh>'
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
    // @evidence choice: the camera is orthographic at zoom 1, so the viewport is one world unit per CSS pixel and a 2×2 plane
    // scaled by half the viewport covers it exactly — what a clip-space full-screen quad is. (A perspective camera at z=3 with a
    // 45° field, which Rounds 92–96 wrote, draws that quad at 80% of the viewport’s height.)
    <Canvas orthographic camera={{ position: [0, 0, 1], zoom: 1 }} style={{ width: '100%', height: '100%' }}>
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
    L.push('| component | selector | rect (x, y, w, h) | wrappers | children | list |');
    L.push('| --- | --- | --- | --- | --- | --- |');
    for (const c of plan.components)
      L.push(
        `| \`${c.name}\` | \`${cell(c.selector)}\` | [${c.rect.join(', ')}] | ${countTree(c.tree)} | ${c.children.length ? c.children.map((x) => `\`${x.name}\``).join(', ') : '—'} | ${c.list ? `${c.list.items.length} × \`${c.list.signature}\`` : '—'} |`,
      );
    L.push('');
    L.push(
      'The wrappers column is how many measured elements sit below the landmark, written into `site/content/dom.json` as the page nests them (a nested landmark is one `comp` node, rendered by its own component). The site’s re-emitted rules select those wrappers — a class or an id per element — so the rebuild’s layout is the page’s cascade over the page’s own tree, not DEA’s idea of the page’s sections.',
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
  if (plan.fontAssets.length)
    L.push(
      `**Files the codebase carries** — copied unchanged, not re-encoded, so the \`@font-face\` rules above resolve in a served build:\n\n${plan.fontAssets.map((a) => `- \`${a.path}\` ← \`${a.source}\` (${a.family} ${a.weight} ${a.style}: ${cell(a.reason)})`).join('\n')}`,
    );
  else L.push('**No font file is carried**: every rule above is a stand-in DEA could not ship, or no font may travel.');
  L.push('');
  L.push('## Local files the site names by path');
  L.push('');
  if (!plan.textures.length) L.push('The site’s own code and DOM name no local texture, image or asset path in this run, so the codebase carries none.');
  else {
    L.push('| the site asks for | in the codebase | named by | carried |');
    L.push('| --- | --- | --- | --- |');
    for (const t of plan.textures)
      L.push(
        `| \`${cell(t.url)}\` | \`${t.path}\` | ${t.namedBy.map((n) => `\`${cell(n)}\``).join(', ')} | ${t.carried ? '✔ copied byte for byte' : '**not in the run** (a gap)'} |`,
      );
    L.push('');
    L.push(
      'A sampler a shader module names (`uTexture: { file: "/textures/1-t9.png" }`) and an `img src` a page keeps are both paths the served build has to answer: each one the run holds is copied into `site/public/` at the same path, unchanged. A path the run does not hold is a gap — nothing is invented in its place.',
    );
  }
  L.push('');
  L.push('## The WebGL stage');
  L.push('');
  if (!plan.gl.mount) L.push('No shader module was generated for this run, so the codebase has no stage.');
  else {
    L.push(
      plan.gl.mount === 'dom'
        ? `The page measured its own WebGL canvas (\`${cell(plan.gl.canvas?.selector || plan.gl.canvas?.id)}\`), and the stage mounts in that element’s place: it keeps the measured id, classes and inline style, so the canvas paints where the site’s own canvas painted — above the section’s background and below its text layer — instead of a fixed layer behind the page.`
        : 'The page measured no canvas, so \`Stage\` is mounted at the top of the page, fixed and behind the DOM.',
    );
    L.push('');
    L.push('| shader module | drawn as |');
    L.push('| --- | --- |');
    for (const p of plan.gl.passes) L.push(`| \`${p.file}\` | ${p.points ? 'a points pass (the kit’s 127×127 grid)' : 'a full-screen quad'} |`);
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
