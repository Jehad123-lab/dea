import { parse } from '@babel/parser';

// Phase 6 (Round 94): L4 — the quality level v5 chapter 2.3 defines as text, measured on the generated code itself.
//
// v5's words: "Code-quality checks (L4): no recorded tapes or frame data in src/; every module has a provenance header;
// typecheck and lint pass; no file over 400 lines; every number in the code is either a cited constant or a named design
// token; swapping one asset or one text string needs a change in one place only."
//
// The gate is written as a reader of the files a generator produced, not as a promise: every rule below returns the files
// and lines it measured, so a failing codebase says which file broke it and why. The two rules that need external tools
// (typecheck, lint) are never faked: the caller runs them and hands in the result, and with no result the rule reads
// `skipped` with the exact command that would run it — a skipped rule is never counted as a pass.
//
// This module imports nothing from the run and touches no disk: `checkL4` takes the file map the codegen stages return, so
// the same gate reads the output of `dea extract --site-code`, of `dea generate`, and of a fixture in a test.

export const L4_SCHEMA = 'dea.l4/1';

/** v5's own number: no file over 400 lines. */
export const L4_MAX_LINES = 400;

export type L4RuleId = 'tapes' | 'provenance' | 'typecheck' | 'lint' | 'file-size' | 'numbers' | 'one-place';

export interface L4Finding {
  rule: L4RuleId;
  /** the file the finding is in, relative to the site folder */
  file: string;
  line?: number;
  /** the literal, string or value the rule measured */
  value?: string;
  message: string;
}

export interface L4ToolResult {
  ok: boolean;
  /** the command that was actually run, quoted in the report */
  command: string;
  /** the last lines of its output; kept short */
  log?: string;
}

export interface L4RuleResult {
  rule: L4RuleId;
  title: string;
  status: 'pass' | 'fail' | 'skipped';
  /** what the rule counted (files, modules, literals…) */
  checked: number;
  findings: L4Finding[];
  note?: string;
}

export interface L4Report {
  schema: typeof L4_SCHEMA;
  level: 'L4';
  pass: boolean;
  files: number;
  lines: number;
  maxLines: number;
  rules: L4RuleResult[];
  notes: string[];
}

export interface L4Options {
  /** v5's 400; a round may tighten it, never loosen it silently */
  maxLines?: number;
  /** the site's design tokens: a name → value map, e.g. from the design run's tokens */
  tokens?: Record<string, string>;
  /** the result of the typecheck command, when the caller ran one */
  typecheck?: L4ToolResult;
  /** the result of the lint command, when the caller ran one */
  lint?: L4ToolResult;
  /** how many findings a rule lists before it summarises (default 40) */
  maxFindings?: number;
}

const MODULE = /\.(ts|tsx|mts|js|jsx|mjs|css)$/i;
const SOURCE = /\.(ts|tsx|mts|js|jsx|mjs)$/i;
const STYLE = /\.css$/i;
// the five tags v5 3.1 names, plus the two a labelled organisation choice and a fitted curve use
const EVIDENCE = /@evidence\s+(measured|decoded|port|glue|src|rt|org|choice|fitted|plan|unknown)\b/;
/**
 * A module may declare that its numbers (or its length) are DEA’s own and say why — the kit’s one input bus is 435 lines and
 * ships byte for byte to every kit. A declaration is read only from the header, is listed by name in the report, and never
 * covers a finding: it turns one into a named exception a reader can check.
 */
const DECLARED_NUMBERS = /@numbers:\s*(glue|measured|port|src|rt)\b/;
const DECLARED_SIZE = /@size:\s*(glue|measured|port|src|rt)\b/;
/** How far above a literal its evidence may sit: a declaration’s own comment block, not a whole file. */
const EVIDENCE_WINDOW = 15;
const TAPE_PATH = /(^|\/)(tapes?|frames?|captures?|matrices)\/|\.tape\.json$|(^|\/)(pipeline|matrices)\.json$|\.bin$/i;
const ASSET_STRING = /\.(png|jpe?g|webp|avif|gif|svg|ico|glb|gltf|ktx2?|hdr|exr|woff2?|ttf|otf|mp4|webm|mp3|ogg|wav)([?#]|$)/i;
/** the arithmetic identities: a 0, a 1 and a −1 are the language's, not the site's design numbers. */
const IDENTITY = new Set([0, 1, -1]);

function countLines(text: string): number {
  if (!text) return 0;
  const n = text.split('\n').length;
  return text.endsWith('\n') ? n - 1 : n;
}

function pushFinding(out: L4Finding[], finding: L4Finding, max: number): void {
  if (out.length < max) out.push(finding);
}

/** A JSON value that is a recorded series: any array of numbers long enough to be a tape, or a frame blob. */
function recordedData(text: string): string | null {
  const t = text.trim();
  if (!t.startsWith('{') && !t.startsWith('[')) return null;
  let doc: unknown;
  try {
    doc = JSON.parse(t);
  } catch {
    return null;
  }
  const look = (v: unknown, path: string): string | null => {
    if (Array.isArray(v)) {
      if (v.length >= 64 && v.every((x) => typeof x === 'number')) return `${path}[] — ${v.length} recorded numbers`;
      for (let i = 0; i < v.length; i++) {
        const r = look(v[i], `${path}[${i}]`);
        if (r) return r;
      }
      return null;
    }
    if (v && typeof v === 'object') {
      for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
        if (/^(rgba|pixels|frames?|base64|data)$/i.test(k) && typeof val === 'string' && val.length > 4096)
          return `${path}.${k} — a ${val.length}-character frame blob`;
        const r = look(val, `${path}.${k}`);
        if (r) return r;
      }
    }
    return null;
  };
  return look(doc, '$');
}

/** Every numeric literal in a module, with the line it sits on. A `-1` is read once, as the negative number it is. */
interface NumLiteral {
  value: number;
  line: number;
}

function numericLiterals(code: string): NumLiteral[] {
  let ast: ReturnType<typeof parse>;
  try {
    ast = parse(code, { sourceType: 'module', plugins: ['typescript', 'jsx'], errorRecovery: true });
  } catch {
    return [];
  }
  const out: NumLiteral[] = [];
  const seen = new Set<unknown>();
  const walk = (node: unknown): void => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const n of node) walk(n);
      return;
    }
    const n = node as { type?: string; start?: number; end?: number; loc?: { start: { line: number } }; [k: string]: unknown };
    if (typeof n.type !== 'string') return;
    if (n.type === 'UnaryExpression' && n.operator === '-' && (n.argument as { type?: string })?.type === 'NumericLiteral') {
      const inner = n.argument as { value: number; loc?: { start: { line: number } } };
      seen.add(n.argument);
      out.push({ value: -Math.abs(inner.value), line: n.loc?.start.line ?? inner.loc?.start.line ?? 0 });
      return;
    }
    if (n.type === 'NumericLiteral' && !seen.has(n)) {
      const v = n as { value: number; loc?: { start: { line: number } } };
      out.push({ value: v.value, line: v.loc?.start.line ?? 0 });
      return;
    }
    for (const [k, v] of Object.entries(n)) {
      if (k === 'loc' || k === 'start' || k === 'end' || k === 'extra') continue;
      walk(v);
    }
  };
  walk(ast.program);
  return out;
}

/** The strings a module holds: quoted literals and template text, which is where an asset path or a sentence lives. */
function stringLiterals(code: string): string[] {
  let ast: ReturnType<typeof parse>;
  try {
    ast = parse(code, { sourceType: 'module', plugins: ['typescript', 'jsx'], errorRecovery: true });
  } catch {
    return [];
  }
  const out: string[] = [];
  const walk = (node: unknown): void => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const n of node) walk(n);
      return;
    }
    const n = node as { type?: string; value?: unknown; [k: string]: unknown };
    if (n.type === 'StringLiteral' && typeof n.value === 'string') {
      out.push(n.value);
      return;
    }
    if (n.type === 'TemplateElement') {
      const cooked = (n.value as { cooked?: string } | undefined)?.cooked;
      if (typeof cooked === 'string' && cooked.trim()) out.push(cooked);
      return;
    }
    for (const [k, v] of Object.entries(n)) {
      if (k === 'loc' || k === 'start' || k === 'end' || k === 'extra') continue;
      walk(v);
    }
  };
  walk(ast.program);
  return out;
}

/** The numbers a stylesheet names as custom properties: the design tokens a generated number may cite. */
export function tokensFromCss(files: Record<string, string>): Record<string, string> {
  const tokens: Record<string, string> = {};
  for (const [name, text] of Object.entries(files)) {
    if (!STYLE.test(name)) continue;
    for (const m of text.matchAll(/--([\w-]+)\s*:\s*([^;\n}]+)/g)) tokens[m[1]] = m[2].trim();
  }
  return tokens;
}

/** Every number a token's value holds, so a literal equal to a token counts as cited (`--space-2: 0.75rem` → 0.75). */
export function tokenNumbers(tokens: Record<string, string>): Set<number> {
  const out = new Set<number>();
  for (const value of Object.values(tokens)) {
    // a colour's digits are not a number a literal may cite (`--ink: #111111` names a colour, not 111111)
    if (/^#/.test(value.trim())) continue;
    for (const m of value.matchAll(/-?\d*\.?\d+/g)) {
      const n = Number(m[0]);
      if (Number.isFinite(n)) out.add(n);
    }
  }
  return out;
}

function ruleTapes(files: Record<string, string>, max: number): L4RuleResult {
  const findings: L4Finding[] = [];
  for (const [name, text] of Object.entries(files)) {
    if (TAPE_PATH.test(name)) {
      pushFinding(findings, { rule: 'tapes', file: name, message: 'a recorded tape or frame file inside the generated code' }, max);
      continue;
    }
    const recorded = recordedData(text);
    if (recorded) pushFinding(findings, { rule: 'tapes', file: name, message: `recorded data inside a generated file: ${recorded}` }, max);
  }
  return {
    rule: 'tapes',
    title: 'no recorded tapes or frame data in src/',
    status: findings.length ? 'fail' : 'pass',
    checked: Object.keys(files).length,
    findings,
    note: 'the run’s own recording (tapes, frames, pipeline.json, data.bin) is evidence and stays in the run folder, never in site/',
  };
}

function ruleProvenance(files: Record<string, string>, max: number): L4RuleResult {
  const findings: L4Finding[] = [];
  const modules = Object.entries(files).filter(([name]) => MODULE.test(name));
  for (const [name, text] of modules) {
    const head = text.split('\n').slice(0, 15).join('\n');
    if (!EVIDENCE.test(head))
      pushFinding(findings, { rule: 'provenance', file: name, line: 1, message: 'no @evidence header in the file’s first 15 lines' }, max);
  }
  const dataFiles = Object.keys(files).filter((name) => !MODULE.test(name)).length;
  return {
    rule: 'provenance',
    title: 'every module has a provenance header',
    status: findings.length ? 'fail' : 'pass',
    checked: modules.length,
    findings,
    note: `${modules.length} module(s) checked; ${dataFiles} data file(s) (JSON, the site’s own package files) carry their provenance in the stage’s dea/provenance.json and their own schema`,
  };
}

function ruleFileSize(files: Record<string, string>, maxLines: number, max: number): L4RuleResult {
  const findings: L4Finding[] = [];
  const declared: string[] = [];
  let lines = 0;
  for (const [name, text] of Object.entries(files)) {
    const n = countLines(text);
    lines += n;
    if (n <= maxLines) continue;
    const head = text.split('\n').slice(0, 15).join('\n');
    if (DECLARED_SIZE.test(head)) {
      declared.push(`${name} (${n} lines, declared)`);
      continue;
    }
    pushFinding(findings, { rule: 'file-size', file: name, value: String(n), message: `${n} lines, over the ${maxLines}-line limit` }, max);
  }
  return {
    rule: 'file-size',
    title: `no file over ${maxLines} lines`,
    status: findings.length ? 'fail' : 'pass',
    checked: Object.keys(files).length,
    findings,
    note: `${lines} line(s) across ${Object.keys(files).length} file(s)${declared.length ? `; declared by its own header: ${declared.join(', ')}` : ''}`,
  };
}

function ruleNumbers(files: Record<string, string>, tokens: Set<number>, max: number): L4RuleResult {
  const findings: L4Finding[] = [];
  const declared: string[] = [];
  let checked = 0;
  let identities = 0;
  let tokenised = 0;
  let declaredCount = 0;
  for (const [name, text] of Object.entries(files)) {
    if (!SOURCE.test(name)) continue;
    const lines = text.split('\n');
    const head = lines.slice(0, 15).join('\n');
    const declares = DECLARED_NUMBERS.test(head);
    if (declares) declared.push(name);
    for (const lit of numericLiterals(text)) {
      checked++;
      if (IDENTITY.has(lit.value)) {
        identities++;
        continue;
      }
      if (tokens.has(lit.value)) {
        tokenised++;
        continue;
      }
      if (declares) {
        declaredCount++;
        continue;
      }
      // a literal is cited when its own line, or the comment above it, carries the evidence for it
      const near = lines.slice(Math.max(0, lit.line - EVIDENCE_WINDOW), lit.line).join('\n');
      if (EVIDENCE.test(near) || /token:/i.test(near)) continue;
      pushFinding(
        findings,
        { rule: 'numbers', file: name, line: lit.line, value: String(lit.value), message: `${lit.value} has no @evidence tag and names no design token` },
        max,
      );
    }
  }
  return {
    rule: 'numbers',
    title: 'every number is a cited constant or a named design token',
    status: findings.length ? 'fail' : 'pass',
    checked,
    findings,
    note: `${checked} numeric literal(s): ${identities} arithmetic identit${identities === 1 ? 'y' : 'ies'} (0, 1, −1), ${tokenised} from a design token (${tokens.size} token value(s)), the rest cited by the line’s @evidence tag${declared.length ? `; ${declaredCount} in a module that declares its numbers (${declared.join(', ')})` : ''}`,
  };
}

function ruleOnePlace(files: Record<string, string>, max: number): L4RuleResult {
  const seen = new Map<string, Set<string>>();
  for (const [name, text] of Object.entries(files)) {
    if (!SOURCE.test(name)) continue;
    for (const s of stringLiterals(text)) {
      const asset = ASSET_STRING.test(s) || /^\/assets\//.test(s) || /^https?:\/\//.test(s);
      const copy = s.length >= 24 && /\s/.test(s) && !/[<>{}=]|=>/.test(s);
      if (!asset && !copy) continue;
      if (!seen.has(s)) seen.set(s, new Set());
      seen.get(s)!.add(name);
    }
  }
  const findings: L4Finding[] = [];
  let duplicated = 0;
  for (const [value, names] of seen) {
    if (names.size < 2) continue;
    duplicated++;
    const list = [...names];
    for (const file of list)
      pushFinding(
        findings,
        {
          rule: 'one-place',
          file,
          value: value.length > 80 ? `${value.slice(0, 77)}…` : value,
          message: `the same ${ASSET_STRING.test(value) ? 'asset path' : 'text'} is written in ${list.length} files (${list.join(', ')}): one place should hold it`,
        },
        max,
      );
  }
  return {
    rule: 'one-place',
    title: 'swapping one asset or one text string needs a change in one place only',
    status: findings.length ? 'fail' : 'pass',
    checked: seen.size,
    findings,
    note: `${seen.size} asset path(s) and sentence(s) found in the generated modules; ${duplicated} written in more than one file (content/ JSON is data, not code, and is not counted)`,
  };
}

function toolRule(rule: 'typecheck' | 'lint', result: L4ToolResult | undefined, title: string): L4RuleResult {
  if (!result)
    return {
      rule,
      title,
      status: 'skipped',
      checked: 0,
      findings: [],
      note: `not run in this process; the same rule is the CI job’s own \`pnpm typecheck\` and \`pnpm lint\`, and \`dea verify --tools\` runs it over the generated folder`,
    };
  return {
    rule,
    title,
    status: result.ok ? 'pass' : 'fail',
    checked: 1,
    findings: result.ok ? [] : [{ rule, file: '.', message: `${result.command} failed${result.log ? `: ${result.log}` : ''}` }],
    note: `\`${result.command}\` ${result.ok ? 'passed' : 'failed'}`,
  };
}

/**
 * The whole gate: seven rules over the files a stage generated, in v5 2.3's own words. A rule with a finding fails the
 * level; a rule nobody ran reads `skipped` and never counts as a pass, so an unverified codebase is visible as one.
 */
export function checkL4(files: Record<string, string>, opts: L4Options = {}): L4Report {
  const max = opts.maxFindings ?? 40;
  const maxLines = opts.maxLines ?? L4_MAX_LINES;
  const tokens = tokenNumbers({ ...tokensFromCss(files), ...(opts.tokens ?? {}) });
  const rules: L4RuleResult[] = [
    ruleTapes(files, max),
    ruleProvenance(files, max),
    toolRule('typecheck', opts.typecheck, 'typecheck passes'),
    toolRule('lint', opts.lint, 'lint passes'),
    ruleFileSize(files, maxLines, max),
    ruleNumbers(files, tokens, max),
    ruleOnePlace(files, max),
  ];
  const lines = Object.values(files).reduce((n, text) => n + countLines(text), 0);
  return {
    schema: L4_SCHEMA,
    level: 'L4',
    pass: rules.every((r) => r.status !== 'fail'),
    files: Object.keys(files).length,
    lines,
    maxLines,
    rules,
    notes: [
      'L4 is measured on the generated code (site/), not on the kit: the kit plays the recording and is scored by the L1–L3 diff.',
      'a skipped rule is not a pass: typecheck and lint are run by the caller, and a report that says `skipped` means nobody ran them.',
    ],
  };
}

export function l4Line(report: L4Report): string {
  const failed = report.rules.filter((r) => r.status === 'fail');
  const skipped = report.rules.filter((r) => r.status === 'skipped');
  return report.pass
    ? `L4: ${report.files} file(s), ${report.lines} line(s) — all ${report.rules.length - skipped.length} rule(s) that ran passed${skipped.length ? `, ${skipped.length} skipped (${skipped.map((r) => r.rule).join(', ')})` : ''}`
    : `L4: ${failed.length} rule(s) failed — ${failed.map((r) => `${r.rule} (${r.findings.length})`).join(', ')}`;
}

const MARK: Record<L4RuleResult['status'], string> = { pass: 'pass', fail: 'FAIL', skipped: 'not run' };

export function renderL4Md(report: L4Report): string {
  const L: string[] = [];
  L.push('# L4 — the generated code’s own quality checks (Phase 6)', '');
  L.push(
    `**${report.pass ? 'Passes' : 'Fails'}** over **${report.files} file(s)**, ${report.lines} line(s); v5’s 400-line limit, a provenance header on every module, no tapes, every number cited, one place per asset and string.`,
    '',
  );
  L.push('| rule | v5 2.3 | result | measured |', '| --- | --- | --- | --- |');
  for (const r of report.rules) {
    const measured = r.status === 'skipped' ? (r.note ?? '') : `${r.checked} checked, ${r.findings.length} finding(s)`;
    L.push(`| \`${r.rule}\` | ${r.title} | **${MARK[r.status]}** | ${measured.replace(/\|/g, '\\|')} |`);
  }
  L.push('');
  for (const r of report.rules) {
    if (!r.findings.length) continue;
    L.push(`## ${r.rule} — ${r.title}`, '');
    for (const f of r.findings) L.push(`- \`${f.file}${f.line ? `:${f.line}` : ''}\`${f.value ? ` \`${f.value}\`` : ''} — ${f.message}`);
    if (r.findings.length >= 40) L.push(`- … and more (the list stops at 40; \`dea verify --json\` carries the same cap)`);
    L.push('');
  }
  if (report.notes.length) {
    L.push('## How this was measured', '');
    for (const n of report.notes) L.push(`- ${n}`);
    L.push('');
  }
  return L.join('\n');
}
