// Site architecture breakdown and online technique research:
// 1. Maps the ordered render & post-processing chain, groups shaders by owner/role, and summarizes DOM-to-WebGL sync,
//    scroll physics, and motion systems from decoded runtime data.
// 2. When custom/minified techniques need external explanation, queries online sources (Codrops, GitHub, Shadertoy, docs)
//    via DEA's web/research module and records source URLs + synthesis notes for building a cleaner, scalable version.

import type { NetworkSummary } from '../see/network.ts';
import { type Passage, type ResearchOptions, research as researchWeb } from '../web/research.ts';
import type { PipelinePass, ProgramSource, ShaderModule } from './generate.ts';
import type { PageLayer } from './pagelayer.ts';

export type PassRole = 'scene' | 'bloom' | 'grade' | 'dom-sync' | 'distortion' | 'antialias' | 'upscale' | 'blur' | 'post';

export interface OrderedPass {
  index: number;
  target: string;
  programs: string[];
  programNames: string[];
  draws: number;
  inputs: string[];
  role: PassRole;
  /** the app class that owns the pass, when the bundle teardown matched one (Bloom, FinalGrade, ScreenPaint, ...) */
  owner?: string | null;
  /** why this role, in words a reader can check */
  reason?: string;
  /** verified: a recorded pass signal or the owning class says so; inferred: a name or a shape suggests it */
  confidence?: 'verified' | 'inferred';
}

export interface ShaderGroup {
  owner: string;
  role: PassRole;
  fullscreen: boolean;
  points: boolean;
  uniforms: string[];
  drivers: string[];
  samplers: string[];
}

export interface ScrollArchitecture {
  mechanism: 'native' | 'wheel' | 'unknown';
  wheelRatio: number | null;
  documentHeight: number | null;
  fixedCount: number;
  movingCount: number;
  staticCount: number;
  hasBackgroundTransitions: boolean;
}

export interface TechniqueSignal {
  id: string;
  label: string;
  evidence: string;
  query: string;
  passages: Passage[];
}

export interface PassSignals {
  /** the pass reads a target it also writes: a simulation ping-pong (feedback) */
  feedback?: boolean;
  /** the pipeline marks the pass as post-processing (it runs after the scene into a target) */
  post?: boolean;
}

/** What a bundle teardown knows about the site's own classes, for naming a pass after its owner. */
export interface TeardownHint {
  classes?: Array<{ name: string; extends?: string | null; library?: boolean; methods?: string[] }>;
  /** GLSL sources by owner (HomeBalloons__fragSp, Bloom__highPassFrag, ScreenPaintDistortion__fragS1, ...) */
  shaders?: Array<{ name: string; owner?: string | null; kind?: string }>;
}

export interface PassClassification {
  role: PassRole;
  confidence: 'verified' | 'inferred';
  reason: string;
  owner: string | null;
}

export interface ArchitectureReport {
  site: string;
  stack: string[];
  postChain: OrderedPass[];
  shaderGroups: ShaderGroup[];
  domSyncDetected: boolean;
  scroll: ScrollArchitecture;
  network: {
    requests: number;
    models: number;
    textures: number;
    fonts: number;
  } | null;
  techniques: TechniqueSignal[];
  synthesisNotes: string[];
}

/** The role a name suggests, or null: shared by passes, shader owners and teardown class names. */
function roleFromWords(text: string): { role: PassRole; reason: string } | null {
  const s = text.toLowerCase();
  if (/smaa|fxaa|msaa|anti.?alias/.test(s)) return { role: 'antialias', reason: 'anti-aliasing pass (SMAA/FXAA/MSAA)' };
  if (/\bfsr\b|upscal|\bcas\b|sharpen|super.?res/.test(s)) return { role: 'upscale', reason: 'upscaling / sharpening pass (FSR, CAS)' };
  if (/bloom|glow|halo|luminance|threshold/.test(s)) return { role: 'bloom', reason: 'bloom / glow threshold pass' };
  if (/pre.?ufx/.test(s)) return { role: 'dom-sync', reason: 'pre-pass that renders the page content into a texture (PreUfx)' };
  if (/post.?ufx|ufx/.test(s)) return { role: 'dom-sync', reason: 'the effect applied over the DOM layer (Ufx)' };
  if (/screenpaint|screen.?paint|paint|distort|warp|fluid|ripple|velocity|trail|cursor/.test(s))
    return { role: 'distortion', reason: 'screen paint / pointer distortion pass' };
  if (/grade|tone.?map|lut|aces|filmic|final/.test(s)) return { role: 'grade', reason: 'final grade / tone mapping pass' };
  if (/blur|kawase|gaussian|bokeh|\bdof\b|downsampl|mip/.test(s)) return { role: 'blur', reason: 'blur / mip chain pass' };
  if (/\bdom\b|quad|fullscreen|overlay|text|plane/.test(s)) return { role: 'dom-sync', reason: 'quad pass that carries DOM content into WebGL' };
  return null;
}

/**
 * Classify one pass from everything the run knows: its program names, where it draws, whether it reads its own target,
 * how many draws it makes, and (from the bundle teardown) the app class that owns its shaders. The reason says which of
 * those decided it, so a reader can check the claim instead of trusting the label.
 */
export function classifyPass(input: {
  names: string[];
  target: string;
  draws: number;
  signals?: PassSignals;
  /** owning class names, best first (the teardown's match) */
  owners?: Array<string | null | undefined>;
  /** per-class hints from the teardown: what the class extends and the methods it has */
  ownerInfo?: Record<string, { extends?: string | null } | undefined>;
}): PassClassification {
  const owners = (input.owners ?? []).filter((o): o is string => Boolean(o));
  const owner = owners[0] ?? null;
  // 1. a recorded signal beats a name
  if (input.signals?.feedback) return { role: 'post', confidence: 'verified', reason: 'reads the target it writes (a simulation ping-pong)', owner };
  // 2. the owner class and its shaders: static code says what the pass is for
  const byOwner = owners.map((o) => roleFromWords(o)).find(Boolean);
  if (byOwner) return { role: byOwner.role, confidence: 'verified', reason: `the class that owns it: ${owner} (${byOwner.reason})`, owner };
  // a class that extends a post-processing base is a pass even when its name says nothing
  const base = owner ? (input.ownerInfo?.[owner]?.extends ?? null) : null;
  if (base && /post|pass|effect|composer|quad/i.test(base))
    return { role: 'post', confidence: 'inferred', reason: `it extends ${base}, a post-processing base class`, owner };
  // 3. the program names
  const byName = roleFromWords(input.names.join(' '));
  if (byName) {
    // a quad-shaped name with many draws is a scene pass, not a DOM quad
    if (byName.role === 'dom-sync' && input.draws > 4 && !/ufx|dom|overlay/i.test(input.names.join(' '))) {
      return { role: 'scene', confidence: 'inferred', reason: `${byName.reason}, but ${input.draws} draws: a scene, not a single quad`, owner };
    }
    return { role: byName.role, confidence: 'inferred', reason: byName.reason, owner };
  }
  // 4. the shape of the pass
  if (input.signals?.post && input.draws <= 2)
    return { role: 'post', confidence: 'inferred', reason: 'runs after the scene into a render target with one draw', owner };
  if (input.draws > 2 || input.target !== 'screen')
    return { role: 'scene', confidence: 'inferred', reason: `${input.draws} draw(s) into ${input.target}: a scene pass`, owner };
  return { role: 'post', confidence: 'inferred', reason: 'one draw to the screen at the end of the chain', owner };
}

/** The role alone, for callers that only need the label. */
export function classifyPassRole(names: string[], target: string, draws: number, signals?: PassSignals): PassRole {
  return classifyPass({ names, target, draws, signals }).role;
}

/**
 * Pair a pass's program names with the app classes that own its shaders (Bloom, FinalGrade, ScreenPaintDistortion).
 * A class name counts when it appears in a program name, so `BloomPass` and `Bloom__highPassFrag` both land on `Bloom`.
 */
export function matchPassOwners(programNames: string[], hint?: TeardownHint | null): string[] {
  const joined = programNames.join(' ').toLowerCase();
  if (!joined) return [];
  const hits: string[] = [];
  const classes = (hint?.classes ?? []).filter((c) => !c.library && c.name.length >= 4);
  for (const c of classes) if (joined.includes(c.name.toLowerCase()) && !hits.includes(c.name)) hits.push(c.name);
  for (const s of hint?.shaders ?? []) {
    const owner = s.owner;
    if (owner && owner.length >= 4 && joined.includes(owner.toLowerCase()) && !hits.includes(owner)) hits.push(owner);
  }
  // longest name first: `ScreenPaintDistortion` is a better owner than `Paint`
  return hits.sort((a, b) => b.length - a.length);
}

export function analyzeArchitecture(input: {
  site: string;
  stack?: string[];
  passes?: PipelinePass[];
  programs?: ProgramSource[];
  mods?: ShaderModule[];
  pageLayer?: PageLayer | null;
  network?: NetworkSummary | null;
  /** static class/shader inventory from the bundle teardown, so a pass is named after the code that builds it */
  teardown?: TeardownHint | null;
}): ArchitectureReport {
  const passes = input.passes ?? [];
  const mods = input.mods ?? [];
  const stack = [...new Set((input.stack ?? []).filter(Boolean))];
  const hint = input.teardown ?? null;
  const ownerInfo: Record<string, { extends?: string | null } | undefined> = {};
  for (const c of hint?.classes ?? []) ownerInfo[c.name] = { extends: c.extends ?? null };

  const postChain: OrderedPass[] = passes.map((p) => {
    // a pass that reads a target it also wrote is a simulation (ping-pong), and that is a recorded fact
    const feedback = p.inputs.includes(p.target);
    const cls = classifyPass({
      names: p.programNames,
      target: p.target,
      draws: p.draws,
      signals: { feedback, post: p.target !== 'screen' },
      owners: matchPassOwners(p.programNames, hint),
      ownerInfo,
    });
    return { ...p, role: cls.role, owner: cls.owner, reason: cls.reason, confidence: cls.confidence };
  });

  const shaderGroups: ShaderGroup[] = mods.map((m) => {
    const cls = classifyPass({
      names: [m.name],
      target: m.fullscreen ? 'screen' : 'rt',
      draws: 1,
      owners: matchPassOwners([m.name, m.file ?? ''], hint),
      ownerInfo,
    });
    return {
      owner: m.name,
      role: cls.role,
      fullscreen: m.fullscreen,
      points: m.points,
      uniforms: m.uniforms.map((u) => u.name),
      drivers: [...new Set(m.uniforms.map((u) => (u.driver ? String(u.driver.kind) : '')).filter(Boolean))],
      samplers: m.textures.map((t) => t.sampler),
    };
  });

  const domSyncDetected =
    postChain.some((p) => p.role === 'dom-sync') || shaderGroups.some((g) => g.role === 'dom-sync' || g.samplers.some((s) => /dom|text|ufx/i.test(s)));

  const pl = input.pageLayer ?? null;
  const scroll: ScrollArchitecture = {
    mechanism: pl ? pl.mechanism : 'unknown',
    wheelRatio: pl?.wheelRatio ?? null,
    documentHeight: pl?.documentHeight ?? null,
    fixedCount: pl?.counts.fixed ?? 0,
    movingCount: pl?.counts.moving ?? 0,
    staticCount: pl?.counts.static ?? 0,
    hasBackgroundTransitions: (pl?.backgrounds.length ?? 0) > 1,
  };

  const techniques: TechniqueSignal[] = [];
  if (postChain.length >= 3) {
    const chainSummary = postChain
      .slice(0, 8)
      .map((p) => `${p.programNames[0] ?? p.role} (${p.role})`)
      .join(' → ');
    techniques.push({
      id: 'post-chain',
      label: 'Ordered WebGL post-processing pipeline',
      evidence: `${postChain.length} passes detected: ${chainSummary}`,
      query: 'three.js custom postprocessing EffectComposer multi pass bloom tone mapping SMAA',
      passages: [],
    });
  }
  if (domSyncDetected) {
    techniques.push({
      id: 'dom-webgl-sync',
      label: 'DOM-to-WebGL quad synchronization',
      evidence: 'Full-screen / quad shaders sampling DOM or UFX textures',
      query: 'sync DOM elements with WebGL Three.js quads scroll shader Codrops',
      passages: [],
    });
  }
  if (scroll.mechanism === 'wheel' || (scroll.wheelRatio !== null && Math.abs(scroll.wheelRatio - 1) > 0.1)) {
    techniques.push({
      id: 'virtual-scroll',
      label: 'Virtual / damped scroll physics',
      evidence: `mechanism=${scroll.mechanism}, wheelRatio=${scroll.wheelRatio ?? 'n/a'}, moving=${scroll.movingCount}`,
      query: 'Lenis smooth scroll React Three Fiber useScroll motion/react architecture',
      passages: [],
    });
  }
  if (shaderGroups.some((g) => g.points)) {
    techniques.push({
      id: 'gpu-particles',
      label: 'GPU particle / point-cloud simulation',
      evidence: `Point-cloud shader(s): ${shaderGroups
        .filter((g) => g.points)
        .map((g) => g.owner)
        .join(', ')}`,
      query: 'Three.js FBO GPGPU particles ping pong render target tutorial',
      passages: [],
    });
  }
  if (shaderGroups.some((g) => g.role === 'distortion')) {
    techniques.push({
      id: 'screen-distortion',
      label: 'Pointer / fluid screen distortion pass',
      evidence: `Distortion shader(s): ${shaderGroups
        .filter((g) => g.role === 'distortion')
        .map((g) => g.owner)
        .join(', ')}`,
      query: 'WebGL screen paint fluid velocity pointer distortion shader Three.js',
      passages: [],
    });
  }

  const synthesisNotes: string[] = [];
  if (scroll.mechanism === 'wheel' || scroll.movingCount > 0) {
    synthesisNotes.push('Use Lenis for smooth wheel damping paired with motion/react useScroll + useTransform instead of fixed-pixel absolute positioning.');
  }
  if (postChain.length > 0) {
    synthesisNotes.push(
      `Preserve pass order (${postChain
        .slice(0, 6)
        .map((p) => p.role)
        .join(' → ')}) in modular R3F / Three.js render targets.`,
    );
  }
  if (domSyncDetected) {
    synthesisNotes.push(
      'Keep text/layout semantic in React/Next.js HTML for accessibility and responsiveness, and bind WebGL planes via ResizeObserver/getBoundingClientRect.',
    );
  }

  return {
    site: input.site,
    stack,
    postChain,
    shaderGroups,
    domSyncDetected,
    scroll,
    network: input.network
      ? {
          requests: input.network.requests,
          models: input.network.models.length,
          textures: input.network.byKind.texture?.count ?? 0,
          fonts: input.network.fonts.length,
        }
      : null,
    techniques,
    synthesisNotes,
  };
}

/**
 * Enrich an ArchitectureReport by searching online for how each detected technique is built.
 * Returns a new report with top passages attached to each technique.
 */
export async function researchArchitecture(
  report: ArchitectureReport,
  options: Omit<ResearchOptions, 'urls'> & { maxTechniques?: number } = {},
): Promise<ArchitectureReport> {
  const limit = options.maxTechniques ?? 3;
  const enriched: TechniqueSignal[] = [];
  for (let i = 0; i < report.techniques.length; i++) {
    const t = report.techniques[i];
    if (i >= limit) {
      enriched.push(t);
      continue;
    }
    try {
      const res = await researchWeb(t.query, {
        ...options,
        pages: options.pages ?? 2,
        passages: options.passages ?? 3,
        timeoutMs: options.timeoutMs ?? 20_000,
      });
      enriched.push({ ...t, passages: res.passages });
    } catch {
      enriched.push(t);
    }
  }
  return { ...report, techniques: enriched };
}

export function renderArchitectureMd(report: ArchitectureReport): string {
  const L: string[] = [
    `# Architecture & Technique Breakdown: ${report.site}`,
    '',
    `- **Stack**: ${report.stack.length ? report.stack.join(', ') : 'none detected'}`,
    `- **DOM-to-WebGL sync**: ${report.domSyncDetected ? 'yes' : 'no'}`,
    `- **Scroll**: ${report.scroll.mechanism}${report.scroll.wheelRatio ? ` (wheelRatio ${report.scroll.wheelRatio})` : ''} · static ${report.scroll.staticCount}, moving ${report.scroll.movingCount}, fixed ${report.scroll.fixedCount}`,
  ];
  if (report.network) {
    L.push(
      `- **Network**: ${report.network.requests} requests · ${report.network.models} 3D models · ${report.network.textures} textures · ${report.network.fonts} fonts`,
    );
  }
  L.push('', '## Ordered Render & Post-Processing Chain', '');
  if (report.postChain.length === 0) {
    L.push('_No multi-pass render graph recorded._', '');
  } else {
    for (const p of report.postChain.slice(0, 30)) {
      L.push(
        `${p.index + 1}. **${p.role}** → \`${p.target}\` (${p.draws} draw${p.draws === 1 ? '' : 's'}): ${p.programNames.join(', ') || 'program'}${p.owner ? ` — owner \`${p.owner}\`` : ''}${p.reason ? ` (${p.reason})${p.confidence === 'inferred' ? ' ≈' : ''}` : ''}`,
      );
    }
    L.push('');
  }
  L.push('## Shaders by Owner / Pass', '');
  if (report.shaderGroups.length === 0) {
    L.push('_No custom shader modules extracted._', '');
  } else {
    for (const g of report.shaderGroups) {
      L.push(
        `- **${g.owner}** (${g.role}${g.fullscreen ? ', fullscreen' : ''}${g.points ? ', points' : ''}): drivers=[${g.drivers.join(', ') || 'none'}], samplers=[${g.samplers.join(', ') || 'none'}]`,
      );
    }
    L.push('');
  }
  L.push('## Techniques & Online Research', '');
  if (report.techniques.length === 0) {
    L.push('_No advanced techniques flagged._', '');
  } else {
    for (const t of report.techniques) {
      L.push(`### ${t.label}`, `- **Evidence**: ${t.evidence}`, `- **Search query**: \`${t.query}\``);
      if (t.passages.length) {
        L.push('- **References**:');
        for (const p of t.passages) L.push(`  - [${p.title || p.url}](${p.url}): ${p.text.slice(0, 200).replace(/\s+/g, ' ')}...`);
      }
      L.push('');
    }
  }
  if (report.synthesisNotes.length) {
    L.push('## Scalable Synthesis Notes', '');
    for (const n of report.synthesisNotes) L.push(`- ${n}`);
    L.push('');
  }
  return L.join('\n');
}
