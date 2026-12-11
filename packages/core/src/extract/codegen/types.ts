// Phase C (v5 handover): the hero's passes as real three.js modules.
//
// The kit DEA has shipped so far plays a recording: every uniform is a tape sample, every matrix is a measured channel. This
// stage turns the site's own decoded code into modules instead — one module per pass owner, holding the class's own update
// logic, its own uniform defaults and its own shader calls, with the pointer, the scroll and the time read from the kit's
// input bus. What it cannot read it refuses, by name, and that pass stays on the recorded tape (the handover's rule: "where
// the decoded logic can't be read, keep that part on the recorded tape and list it in the report").
//
// Nothing here guesses. A name that is not (a) a member of the class itself, (b) a uniform the class's own shaders declare,
// (c) a declaration that sits in the decoded bundle, (d) a three.js export at the bundle's own revision, (e) a browser
// global, or (f) one of the three page singletons the kit supplies from its bus (`input`, `scrollManager`, `properties`) is
// an unresolved name, and a module with one unresolved name is not written at all.

export interface CodegenSite {
  /** the site's URL, as the run knows it */
  site: string;
}

/** One pass of the recorded render graph, as the hero plan reads it. */
export interface HeroPassRow {
  /** the pass's index in the recorded graph */
  index: number;
  /** the recorded program the pass drew with (the recorder's own id, a number or a name like `p1`) */
  program: string | number;
  /** the program's recorded name (`ShaderMaterial`, `RawShaderMaterial`) */
  programName: string;
  /** the site class that owns the pass, from the pass map (architecture.ts) */
  owner: string | null;
  /** the architecture's role for the pass */
  role: string;
  /** the decoded GLSL file the program runs, when the teardown's fingerprint matched one */
  shader: string | null;
  draws: number;
  /** what the pass read (render targets and textures, in the recorder's words) */
  inputs: string[];
  /** verified: a recorded signal or the owning class's own GLSL; likely: a name or a shape suggested it */
  confidence: 'verified' | 'likely';
  /** why this pass is part of the hero, in words a reader can check */
  evidence: string[];
}

/** A module the codegen wrote for one pass. */
export interface HeroModule {
  pass: number;
  program: string | number;
  /** the site class the module is the translation of */
  owner: string;
  /** `rebuild/hero/<Owner>.js` */
  file: string;
  /** the module's own bytes */
  code: string;
  /** every decoded declaration the module carries, with its own source location */
  decoded: string[];
  /** what the kit supplies through its bus, and the bus field each read maps to */
  adapters: Array<{ name: string; from: string }>;
  /** the app's own singletons the module imports from the layer (Phase D) */
  singletons: string[];
  /**
   * the names the site's own code tests for and the bundle never declares (`typeof setImmediate`, `window.jQuery`), bound to
   * `undefined` — the value an absent global has — with the site's own test as the evidence (Round 91)
   */
  probes: Array<{ name: string; evidence: string }>;
  /** the module's own lines of code (the class's own statements, not the header) */
  lines: number;
  /** the decoded GLSL files the pass's program runs (empty when the fingerprint matched none) */
  shaders: string[];
}

/** A pass that could not be turned into a module, and the names that stopped it. */
export interface HeroGap {
  pass: number;
  program: string | number;
  owner: string | null;
  /** the names nothing in the evidence resolves, in the order the reader meets them */
  unresolved: string[];
  /** the whole reason in one line, for the report */
  reason: string;
  /** where the class was read from, when it was found at all */
  from: string | null;
}

export interface HeroPlan {
  site: string;
  passes: HeroPassRow[];
  modules: HeroModule[];
  gaps: HeroGap[];
  /** the passes the plan leaves on the recorded tape: a module was not attempted or did not resolve */
  tape: number[];
  /** the decoded bundle's own numbers, so a report can say what it read */
  bundle: { modules: number; classes: number; shaders: number } | null;
  /** the app's own singleton layer the modules read (Phase D), when any module needed one */
  layer?: HeroLayerSummary | null;
  /** the layer module's own bytes (`public/rebuild/hero/singletons.js`), when the plan carries a layer */
  layerModule?: string | null;
}

/** One carried singleton, as the report and the manifest say it. */
export interface HeroLayerRow {
  name: string;
  className: string;
  /** the decoded declarations the singleton's own closure carries */
  decls: number;
  lines: number;
  /** the byte the bundle's own `const … = new …` sits at */
  at: number;
}

/**
 * The singleton layer as a plan carries it: what the modules import, what the layer refused and why, and the site's own init
 * statements it runs. Kept structural (no reference back to the codegen) so a report, a manifest and a test can read it.
 */
export interface HeroLayerSummary {
  /** the carried singletons, dependencies first */
  order: string[];
  accepted: HeroLayerRow[];
  refused: Array<{ name: string; className: string; unresolved: string[]; reason: string }>;
  /** every class the layer declares, so a module knows not to carry it too */
  classes: string[];
  boot: Array<{ code: string; at: number; target: string }>;
  bootSkipped: Array<{ code: string; at: number; reason: string }>;
  glue: Array<{ member: string; code: string; at: number; from: string }>;
  /** the presence-tested names the layer binds to `undefined`, with the site's own test as the evidence (Round 91) */
  probes: Array<{ name: string; evidence: string }>;
  /** the library declarations the layer carries from the bundle's own bytes (`SplitType` ← `splittype`), Round 91 */
  libraries: Array<{ name: string; library: string }>;
  /** the emitted module's own line count, as a reader sees it when they open the file */
  lines: number;
  /** one line for extract.md and the console */
  line: string;
}

/** A declaration the codegen can emit: its own bytes, its module and where it sat in the bundle. */
export interface DecodedDecl {
  /** the name the declaration binds (`math`, `properties`, `GoalTunnels`, `_v$4`) */
  name: string;
  /** `modules/364_ScreenPaint.js` */
  file: string;
  /** the declaration's own source, exactly as the bundle carries it */
  code: string;
  /** byte range in the bundle, for the evidence tag */
  start: number;
  end: number;
  kind: 'class' | 'function' | 'const' | 'let' | 'var';
  /** the class's own methods, when the declaration is a class */
  methods?: string[];
  /**
   * the library span the declaration sits in, when it is another library's code the bundle carries (`splittype`, `vimeo`, …).
   * Round 91: such a declaration is carried from the bundle's own bytes like any other, and this field is how every tag, every
   * report and every test says which library it came from instead of quietly calling it the site's own.
   */
  library?: string;
}

/** What a name resolved to. */
export type Resolution =
  | { kind: 'self' } // a class member, or `this`
  | { kind: 'uniform'; name: string } // a uniform the class's own shaders declare
  | { kind: 'decoded'; decl: DecodedDecl }
  | { kind: 'three'; name: string }
  /** a three.js example module (`SVGLoader`), imported from its own subpath at the kit's revision (Round 91) */
  | { kind: 'three-example'; name: string; from: string }
  | { kind: 'global'; name: string }
  | { kind: 'adapter'; name: string; from: string } // a page singleton the kit's bus supplies
  | { kind: 'singleton'; name: string } // the app's own singleton, carried by the layer (Phase D)
  | { kind: 'unresolved' };
