import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import type { L4ToolResult } from './l4.ts';

// Phase 6 (Round 94): the two L4 rules that are commands — typecheck and lint — run for real by the caller.
//
// `checkL4` never pretends: it takes their results and marks the rules `skipped` when nobody ran them. This module runs
// them, so `dea verify --tools` and the CI gate hand in a real exit code and a real log.
//
// Typechecking a generated site without installing its dependencies: the site's own modules are checked, and the packages it
// imports (react, next, three, @react-three/fiber) are declared as `any` in a file the tool writes beside them, so an error
// inside the generated code is caught while an uninstalled dependency is not reported as one. The declaration file is named
// in the report; the site's own package.json is not touched.

/** Walk up from `from` for a tool in a node_modules/.bin (the repo's own, whatever folder the run was unpacked into). */
export function findBin(name: string, from: string = process.cwd()): string | null {
  let dir = resolve(from);
  for (let i = 0; i < 12; i++) {
    for (const candidate of [join(dir, 'node_modules', '.bin', name), join(dir, 'node_modules', '.bin', `${name}.cmd`)]) {
      if (existsSync(candidate)) return candidate;
    }
    const up = dirname(dir);
    if (up === dir) break;
    dir = up;
  }
  return null;
}

function exec(command: string, args: string[], cwd: string): Promise<{ code: number; log: string }> {
  return new Promise((done) => {
    const child = spawn(command, args, { cwd, env: process.env, shell: process.platform === 'win32' });
    let out = '';
    const add = (b: Buffer): void => {
      out += b.toString();
      if (out.length > 40_000) out = out.slice(-40_000);
    };
    child.stdout?.on('data', add);
    child.stderr?.on('data', add);
    child.on('error', (e) => done({ code: 127, log: `${e.message}` }));
    child.on('close', (code) => done({ code: code ?? 1, log: out }));
  });
}

/** The tail of a tool's output, for a report that has to stay readable. */
function tail(log: string, lines = 12): string {
  return log
    .split('\n')
    .filter((l) => l.trim())
    .slice(-lines)
    .join('\n');
}

/**
 * The declaration file the gate writes beside the generated code: the packages the site imports are `any` (the site's own
 * types are what is checked), and three's members are listed from the generated code itself — every `THREE.<Name>` a module
 * uses is declared as a value and a type, so `import type * as THREE` resolves the way it will once three is installed.
 */
function environmentDts(files: string[]): string {
  const three = new Set<string>();
  /** every named import from a package the site has not installed, by package */
  const named = new Map<string, Set<string>>();
  for (const text of files) {
    for (const m of text.matchAll(/\bTHREE\.([A-Za-z_]\w*)/g)) three.add(m[1]);
    for (const m of text.matchAll(/import\s+(?:type\s+)?\{([^}]+)\}\s+from\s+'([^'.][^']*)'/g)) {
      const pkg = m[2];
      if (!named.has(pkg)) named.set(pkg, new Set());
      for (const name of m[1].split(',')) {
        // `import { createElement, type ReactNode } from 'react'`: an inline `type` modifier is part of the specifier, not its
        // name — read whole, it wrote `export const type ReactNode: any;` into this file and tsc rejected its own declarations
        const n = name
          .trim()
          .replace(/^type\s+/, '')
          .split(/\s+as\s+/)
          .pop()
          ?.trim();
        if (n && /^[A-Za-z_$][\w$]*$/.test(n)) named.get(pkg)!.add(n);
      }
    }
  }
  const declared = (names: Set<string>): string =>
    [...names]
      .sort()
      .map((n) => `  export const ${n}: any;\n  export type ${n} = any;`)
      .join('\n');
  // three is read as a namespace in the emitted engine, so its members are the ones the code names
  named.set('three', new Set([...three, ...(named.get('three') ?? [])]));
  const modules = [...named.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([pkg, names]) => `declare module '${pkg}' {\n${declared(names)}\n}`);
  return `// written by DEA's L4 gate (dea verify --tools), not by the site: the packages the generated code imports are declared as
// \`any\` so the site's own modules are typechecked without installing them. Delete this file after \`npm install\`.
declare module 'react-dom';
declare module 'react/jsx-runtime';
declare module 'next';
declare module 'next/link';
declare module 'three/examples/jsm/*';
declare module '*.css';
${modules.join('\n')}
declare namespace JSX {
  interface IntrinsicAttributes {
    key?: any;
  }
  interface IntrinsicElements {
    [elem: string]: any;
  }
  interface Element {}
  interface ElementClass {}
  interface ElementAttributesProperty {}
  interface ElementChildrenAttribute {}
}
`;
}

export interface L4ToolOptions {
  /** which folder to check; the generated site's root */
  dir: string;
  /** where to look for the tools (default: the folder, then up) */
  from?: string;
  /** skip typecheck or lint */
  only?: 'typecheck' | 'lint' | null;
  timeoutMs?: number;
}

/**
 * Run `tsc --noEmit` over every generated `.ts`/`.tsx` module, and `biome lint` over the whole folder. Both commands are
 * quoted in the result, so a report says exactly what proved (or failed) the rule.
 */
export async function runL4Tools(opts: L4ToolOptions): Promise<{ typecheck?: L4ToolResult; lint?: L4ToolResult }> {
  const dir = opts.dir;
  const from = opts.from ?? process.cwd();
  const out: { typecheck?: L4ToolResult; lint?: L4ToolResult } = {};
  const paths = await listSource(dir);
  const files = await Promise.all(paths.map((p) => readFile(p, 'utf8').catch(() => '')));
  if (opts.only !== 'lint') {
    if (!paths.length) {
      out.typecheck = { ok: true, command: 'tsc --noEmit (no .ts/.tsx module in the folder)', log: '' };
    } else {
      const tsc = findBin('tsc', from) ?? findBin('tsc', dir);
      if (!tsc)
        out.typecheck = {
          ok: false,
          command: 'tsc --noEmit',
          log: 'TypeScript is not installed where the gate looked (node_modules/.bin/tsc); a skipped rule is not a pass',
        };
      else {
        const env = join(dir, '.l4', 'environment.d.ts');
        await mkdir(dirname(env), { recursive: true });
        await writeFile(env, environmentDts(files));
        const args = [
          '--noEmit',
          // a tsconfig.json in the folder would be read for a bare invocation; an explicit file list must say so
          '--ignoreConfig',
          '--strict',
          '--skipLibCheck',
          '--target',
          'ES2022',
          '--module',
          'esnext',
          '--moduleResolution',
          'bundler',
          '--resolveJsonModule',
          '--jsx',
          'preserve',
          // the site's shader modules are the kit's own `.js`: read them, do not typecheck them
          '--allowJs',
          '--checkJs',
          'false',
          ...paths,
          env,
        ];
        const r = await exec(tsc, args, dir);
        out.typecheck = {
          ok: r.code === 0,
          command: `tsc --noEmit over ${paths.length} module(s), external packages declared as any (.l4/environment.d.ts)`,
          log: r.code === 0 ? '' : tail(r.log),
        };
      }
    }
  }
  if (opts.only !== 'typecheck') {
    const biome = findBin('biome', from) ?? findBin('biome', dir);
    if (!biome)
      out.lint = {
        ok: false,
        command: 'biome lint',
        log: 'Biome is not installed where the gate looked (node_modules/.bin/biome); a skipped rule is not a pass',
      };
    else {
      // the source files only: the gate's own declaration file is not the site's code, and biome must run inside the folder
      const r = await exec(biome, ['lint', '--no-errors-on-unmatched', ...paths.map((p) => relative(dir, p))], dir);
      out.lint = { ok: r.code === 0, command: `biome lint ${dir}`, log: r.code === 0 ? '' : tail(r.log, 16) };
    }
  }
  return out;
}

async function listSource(dir: string): Promise<string[]> {
  const files: string[] = [];
  const walk = async (rel: string): Promise<void> => {
    const entries = await readdir(join(dir, rel), { withFileTypes: true }).catch(() => []);
    for (const e of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      const child = rel ? `${rel}/${e.name}` : e.name;
      if (e.name === 'node_modules' || e.name === '.l4') continue;
      if (e.isDirectory()) await walk(child);
      else if (e.isFile() && /\.tsx?$/.test(e.name)) files.push(join(dir, child));
    }
  };
  await walk('');
  return files;
}

/** Read a tool's log for the JSON form of a report; a long log is cut to its last lines. */
export async function readToolLog(path: string): Promise<string | null> {
  return readFile(path, 'utf8').catch(() => null);
}
