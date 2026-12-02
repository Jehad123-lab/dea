/**
 * DEA's own stack detector. Small, readable rules; no third-party fingerprint data.
 * (Wappalyzer's data is GPL-3.0, so it is never bundled; see THIRD_PARTY_NOTICES.md.)
 *
 * Labels:
 *  - Verified: a runtime marker the library creates itself (a global, a DOM marker it adds,
 *    its devtools hook, a generator tag or a response header that names it).
 *  - Inferred: a naming convention (file names, URL paths, class-name patterns).
 */
import type { Evidence, Fact, Label } from '../types.ts';

export interface StackSignals {
  probes: Record<string, unknown>;
  meta: Record<string, string>;
  scripts: string[];
  requestUrls: string[];
  htmlClass: string;
  htmlAttrs: Record<string, string>;
  documentHeaders: Record<string, string>;
  threeRevision?: string | null;
  reactRenderers?: Array<{ version: string | null; packageName: string | null }>;
  shaderCount?: number;
  contexts?: number;
  /**
   * The page's own scripts, read after the recording so the chunks a site loads late count (igloo.inc's three.js arrives in
   * an App3D chunk after the first paint). Only text that was actually downloaded is passed in: a marker found here is what
   * the site shipped, not a name DEA guessed.
   */
  bundles?: Array<{ url: string; text: string }>;
}

export type Category =
  | '3d / webgl'
  | 'animation'
  | 'smooth scroll'
  | 'ui framework'
  | 'meta-framework'
  | 'site builder'
  | 'page transitions'
  | 'css'
  | 'build tool'
  | 'hosting'
  | 'cms'
  | 'analytics'
  | 'library';

export interface StackHit {
  id: string;
  name: string;
  category: Category;
  version: string | null;
  label: Label;
  versionLabel: Label;
  evidence: Evidence[];
  why?: string;
}

type Rule = (s: StackSignals) => Omit<StackHit, 'id' | 'name' | 'category'> | null;

const str = (v: unknown): string | null => (v === null || v === undefined || v === false ? null : String(v));

function urlMatch(s: StackSignals, re: RegExp): { url: string; m: RegExpMatchArray } | null {
  for (const url of [...s.scripts, ...s.requestUrls]) {
    const m = url.match(re);
    if (m) return { url, m };
  }
  return null;
}

function verified(version: string | null, evidence: Evidence[], versionLabel: Label = version ? 'Verified' : 'Unknown') {
  return { version, label: 'Verified' as Label, versionLabel, evidence };
}

function inferred(version: string | null, evidence: Evidence[], why: string) {
  return { version, label: 'Inferred' as Label, versionLabel: (version ? 'Inferred' : 'Unknown') as Label, evidence, why };
}

const RULES: Array<{ id: string; name: string; category: Category; rule: Rule }> = [
  {
    id: 'three',
    name: 'three.js',
    category: '3d / webgl',
    rule: (s) => {
      const rev = str(s.probes.three) ?? str(s.threeRevision);
      if (rev) {
        const ev: Evidence[] = [{ source: 'global', pointer: 'window.__THREE__', excerpt: rev }];
        return verified(`r${rev.replace(/^r/, '')}`, ev);
      }
      const u = urlMatch(s, /three(?:@|\/)(?:0\.)?(\d{2,3})(?:\.\d+)?|three(?:\.module)?(?:\.min)?\.js/i);
      if (u)
        return inferred(
          u.m[1] ? `r${u.m[1]}` : null,
          [{ source: 'script-url', pointer: u.url }],
          'a script is named like three.js, but window.__THREE__ was not set',
        );
      return null;
    },
  },
  {
    id: 'gsap',
    name: 'GSAP',
    category: 'animation',
    rule: (s) => {
      const g = str(s.probes.gsap);
      if (g) return verified(g, [{ source: 'global', pointer: 'window.gsap.version', excerpt: g }]);
      const list = s.probes.gsapVersions as string[] | null;
      if (Array.isArray(list) && list.length) {
        return verified(list[list.length - 1], [{ source: 'global', pointer: 'window.gsapVersions', excerpt: JSON.stringify(list) }]);
      }
      const tm = str(s.probes.tweenMax);
      if (tm) return verified(tm, [{ source: 'global', pointer: 'window.TweenMax.version', excerpt: tm }]);
      const u = urlMatch(s, /gsap(?:@|\/)(\d+\.\d+\.\d+)|\/gsap(?:\.min)?\.js|TweenMax(?:\.min)?\.js/i);
      if (u) return inferred(u.m[1] ?? null, [{ source: 'script-url', pointer: u.url }], 'a script is named like GSAP');
      return null;
    },
  },
  {
    id: 'scrolltrigger',
    name: 'GSAP ScrollTrigger',
    category: 'animation',
    rule: (s) => {
      const v = str(s.probes.scrollTrigger);
      if (v) return verified(v === 'present' ? null : v, [{ source: 'global', pointer: 'window.ScrollTrigger', excerpt: v }]);
      const u = urlMatch(s, /ScrollTrigger(?:\.min)?\.js/i);
      if (u) return inferred(null, [{ source: 'script-url', pointer: u.url }], 'a script is named ScrollTrigger');
      return null;
    },
  },
  {
    id: 'lenis',
    name: 'Lenis',
    category: 'smooth scroll',
    rule: (s) => {
      const v = str(s.probes.lenisVersion);
      if (v) return verified(v, [{ source: 'global', pointer: 'window.lenisVersion', excerpt: v }]);
      if (/(^|\s)lenis(\s|$)/.test(s.htmlClass)) {
        return verified(null, [{ source: 'dom', pointer: '<html class>', excerpt: s.htmlClass.slice(0, 120) }]);
      }
      const u = urlMatch(s, /lenis(?:@|\/)(\d+\.\d+\.\d+)|lenis(?:\.min)?\.js/i);
      if (u) return inferred(u.m[1] ?? null, [{ source: 'script-url', pointer: u.url }], 'a script is named like Lenis');
      return null;
    },
  },
  {
    id: 'locomotive',
    name: 'Locomotive Scroll',
    category: 'smooth scroll',
    rule: (s) => {
      if (s.probes.locomotive) return verified(null, [{ source: 'global', pointer: 'window.LocomotiveScroll' }]);
      if (/has-scroll-smooth|has-scroll-init/.test(s.htmlClass))
        return verified(null, [{ source: 'dom', pointer: '<html class>', excerpt: s.htmlClass.slice(0, 120) }]);
      return null;
    },
  },
  {
    id: 'react',
    name: 'React',
    category: 'ui framework',
    rule: (s) => {
      const r = (s.reactRenderers ?? []).find((x) => x.version);
      if (r?.version) {
        return verified(r.version, [
          { source: 'global', pointer: '__REACT_DEVTOOLS_GLOBAL_HOOK__.inject()', excerpt: `${r.packageName ?? 'react-dom'} ${r.version}` },
        ]);
      }
      const g = str(s.probes.react);
      if (g) return verified(g, [{ source: 'global', pointer: 'window.React.version', excerpt: g }]);
      if (s.probes.reactFiber)
        return verified(null, [{ source: 'dom', pointer: 'element.__reactFiber$… / __reactContainer$…', excerpt: 'React internal keys on DOM nodes' }]);
      return null;
    },
  },
  {
    id: 'next',
    name: 'Next.js',
    category: 'meta-framework',
    rule: (s) => {
      const v = str(s.probes.next);
      const ev: Evidence[] = [];
      if (v) ev.push({ source: 'global', pointer: 'window.next', excerpt: v });
      if (s.probes.nextData) ev.push({ source: 'dom', pointer: 'script#__NEXT_DATA__' });
      if (s.probes.nextAppRouter) ev.push({ source: 'global', pointer: 'self.__next_f (App Router)' });
      const h = s.documentHeaders['x-powered-by'];
      if (h && /next\.js/i.test(h)) ev.push({ source: 'header', pointer: 'x-powered-by', excerpt: h });
      for (const k of ['x-nextjs-cache', 'x-nextjs-prerender'])
        if (s.documentHeaders[k]) ev.push({ source: 'header', pointer: k, excerpt: s.documentHeaders[k] });
      // Round 75: which router the site runs. __next_f is the App Router's streaming payload, __NEXT_DATA__ is the Pages
      // Router's props script; a kit written from this evidence uses the same one (chapter 13).
      const router = s.probes.nextAppRouter ? 'app' : s.probes.nextData || s.probes.nextRoot ? 'pages' : null;
      if (ev.length)
        return {
          ...verified(v && v !== 'present' ? v : null, ev),
          ...(router
            ? {
                why: `${router === 'app' ? 'App Router' : 'Pages Router'} (${router === 'app' ? 'self.__next_f streams the App Router payload' : '__NEXT_DATA__ / #__next'})`,
              }
            : {}),
        };
      const u = urlMatch(s, /\/_next\/static\//);
      if (u) return inferred(null, [{ source: 'script-url', pointer: u.url }], 'assets are served from /_next/static/, the Next.js build folder');
      return null;
    },
  },
  {
    id: 'nuxt',
    name: 'Nuxt',
    category: 'meta-framework',
    rule: (s) => {
      if (s.probes.nuxt) return verified(null, [{ source: 'global', pointer: 'window.__NUXT__ / #__NUXT_DATA__' }]);
      const u = urlMatch(s, /\/_nuxt\//);
      if (u) return inferred(null, [{ source: 'script-url', pointer: u.url }], 'assets are served from /_nuxt/');
      return null;
    },
  },
  {
    id: 'vue',
    name: 'Vue',
    category: 'ui framework',
    rule: (s) => {
      const app = str(s.probes.vue3App);
      if (app) return verified(app === 'unknown' ? null : app, [{ source: 'dom', pointer: 'element.__vue_app__.version', excerpt: app }]);
      const g = str(s.probes.vue);
      if (g) return verified(g, [{ source: 'global', pointer: 'window.Vue.version', excerpt: g }]);
      if (s.probes.vue2) return verified('2.x', [{ source: 'dom', pointer: 'element.__vue__' }], 'Inferred');
      if (s.probes.vueDevtoolsGlobal) return verified(null, [{ source: 'global', pointer: 'window.__VUE__' }]);
      return null;
    },
  },
  {
    id: 'sveltekit',
    name: 'SvelteKit',
    category: 'meta-framework',
    rule: (s) => (s.probes.svelteKit ? verified(null, [{ source: 'global', pointer: 'window.__sveltekit_*' }]) : null),
  },
  {
    id: 'astro',
    name: 'Astro',
    category: 'meta-framework',
    rule: (s) => {
      const gen = s.meta.generator ?? '';
      if (/astro/i.test(gen)) return verified(gen.match(/v?(\d+\.\d+\.\d+)/)?.[1] ?? null, [{ source: 'meta', pointer: 'meta[name=generator]', excerpt: gen }]);
      if (s.probes.astroIsland) return verified(null, [{ source: 'dom', pointer: '<astro-island>' }]);
      // Round 75: lusion.co ships no generator tag and no island, but every asset comes from /_astro/, the folder Astro's
      // build writes. That folder is Astro's own convention, so it is evidence; it is Inferred because a copied file name can
      // carry it too.
      const u = urlMatch(s, /\/_astro\/|astro(?:@|\/)(\d+\.\d+\.\d+)/i);
      if (u) return inferred(u.m?.[1] ?? null, [{ source: 'script-url', pointer: u.url }], 'assets are served from /_astro/, the folder an Astro build writes');
      return null;
    },
  },
  {
    id: 'svelte',
    name: 'Svelte',
    category: 'ui framework',
    rule: (s) => {
      if (s.probes.svelte) return verified(null, [{ source: 'global', pointer: 'window.__svelte', excerpt: 'the Svelte runtime marker' }]);
      const scoped = Number(s.probes.svelteClasses ?? 0);
      if (scoped > 0)
        return inferred(
          null,
          [{ source: 'dom', pointer: 'class attributes', excerpt: `${scoped} element(s) carry a svelte-xxxxxxx scope class` }],
          'Svelte adds its scope class to the elements a component renders',
        );
      const bundle = bundleMarker(s, /__svelte/);
      if (bundle) return inferred(null, [{ source: 'script-url', pointer: bundle.url, excerpt: '__svelte' }], 'the bundle carries Svelte’s runtime marker');
      return null;
    },
  },
  {
    id: 'r3f',
    name: 'React Three Fiber',
    category: '3d / webgl',
    rule: (s) => {
      if (s.probes.r3f)
        return verified(null, [{ source: 'webgl', pointer: 'Object3D.__r3f', excerpt: 'React Three Fiber’s marker on the objects it created' }]);
      const bundle = bundleMarker(s, /__r3f|@react-three\/fiber|react-three-fiber/);
      if (bundle)
        return inferred(
          null,
          [{ source: 'script-url', pointer: bundle.url, excerpt: '__r3f / @react-three/fiber in the bundle' }],
          'a bundle name for the React renderer of three.js',
        );
      return null;
    },
  },
  {
    id: 'webflow',
    name: 'Webflow',
    category: 'site builder',
    rule: (s) => {
      const ev: Evidence[] = [];
      const gen = s.meta.generator ?? '';
      if (/webflow/i.test(gen)) ev.push({ source: 'meta', pointer: 'meta[name=generator]', excerpt: gen });
      if (s.probes.webflowSite) ev.push({ source: 'dom', pointer: 'html[data-wf-site]', excerpt: String(s.probes.webflowSite) });
      if (s.probes.webflowGlobal) ev.push({ source: 'global', pointer: 'window.Webflow' });
      if (ev.length) return verified(null, ev);
      const u = urlMatch(s, /website-files\.com|assets\.website-files|webflow\.com\/js/i);
      if (u) return inferred(null, [{ source: 'script-url', pointer: u.url }], 'assets come from Webflow’s CDN');
      return null;
    },
  },
  {
    id: 'framer',
    name: 'Framer',
    category: 'site builder',
    rule: (s) => {
      const ev: Evidence[] = [];
      const gen = s.meta.generator ?? '';
      if (/framer/i.test(gen)) ev.push({ source: 'meta', pointer: 'meta[name=generator]', excerpt: gen });
      if (s.probes.framerBadge) ev.push({ source: 'dom', pointer: '#__framer-badge-container' });
      const g = s.probes.framerGlobals as string[] | null;
      if (g?.length) ev.push({ source: 'global', pointer: `window.${g[0]}` });
      if (Number(s.probes.framerDataAttrs) > 0) ev.push({ source: 'dom', pointer: '[data-framer-name]', excerpt: `${s.probes.framerDataAttrs} elements` });
      if (ev.length) return verified(gen.match(/(\d+[\w.-]*)/)?.[1] ?? null, ev, gen.match(/\d/) ? 'Verified' : 'Unknown');
      const u = urlMatch(s, /framerusercontent\.com|framer\.com\/m\//i);
      if (u) return inferred(null, [{ source: 'script-url', pointer: u.url }], 'assets come from Framer’s CDN (could be an embedded Framer component)');
      return null;
    },
  },
  {
    id: 'wordpress',
    name: 'WordPress',
    category: 'cms',
    rule: (s) => {
      const gen = s.meta.generator ?? '';
      if (/wordpress/i.test(gen))
        return verified(gen.match(/(\d+\.\d+(\.\d+)?)/)?.[1] ?? null, [{ source: 'meta', pointer: 'meta[name=generator]', excerpt: gen }]);
      if (s.probes.wordpress) return inferred(null, [{ source: 'dom', pointer: 'link/script under /wp-content/' }], 'files live under /wp-content/');
      return null;
    },
  },
  {
    id: 'shopify',
    name: 'Shopify',
    category: 'site builder',
    rule: (s) => (s.probes.shopify ? verified(null, [{ source: 'global', pointer: 'window.Shopify' }]) : null),
  },
  {
    id: 'pixi',
    name: 'PixiJS',
    category: '3d / webgl',
    rule: (s) => {
      const v = str(s.probes.pixi);
      return v ? verified(v === 'present' ? null : v, [{ source: 'global', pointer: 'window.PIXI.VERSION', excerpt: v }]) : null;
    },
  },
  {
    id: 'babylon',
    name: 'Babylon.js',
    category: '3d / webgl',
    rule: (s) => {
      const v = str(s.probes.babylon);
      return v ? verified(v, [{ source: 'global', pointer: 'window.BABYLON.Engine.Version', excerpt: v }]) : null;
    },
  },
  {
    id: 'spline',
    name: 'Spline',
    category: '3d / webgl',
    rule: (s) => {
      if (s.probes.splineViewer) return verified(null, [{ source: 'dom', pointer: '<spline-viewer>' }]);
      const u = urlMatch(s, /@splinetool|prod\.spline\.design|\.splinecode/i);
      return u ? inferred(null, [{ source: 'script-url', pointer: u.url }], 'a Spline scene or runtime is loaded') : null;
    },
  },
  {
    id: 'unicorn',
    name: 'Unicorn Studio',
    category: '3d / webgl',
    rule: (s) => {
      const v = str(s.probes.unicornStudio);
      return v ? verified(v === 'present' ? null : v, [{ source: 'global', pointer: 'window.UnicornStudio' }]) : null;
    },
  },
  {
    id: 'lottie',
    name: 'Lottie',
    category: 'animation',
    rule: (s) => {
      const v = str(s.probes.lottie);
      if (v) return verified(v === 'present' ? null : v, [{ source: 'global', pointer: 'window.lottie' }]);
      if (s.probes.lottiePlayer) return verified(null, [{ source: 'dom', pointer: '<lottie-player>/<dotlottie-player>' }]);
      return null;
    },
  },
  {
    id: 'barba',
    name: 'Barba.js',
    category: 'page transitions',
    rule: (s) => {
      const v = str(s.probes.barba);
      return v ? verified(v === 'present' ? null : v, [{ source: 'global', pointer: 'window.barba' }]) : null;
    },
  },
  {
    id: 'jquery',
    name: 'jQuery',
    category: 'library',
    rule: (s) => {
      const v = str(s.probes.jquery);
      return v ? verified(v, [{ source: 'global', pointer: 'jQuery.fn.jquery', excerpt: v }]) : null;
    },
  },
  {
    id: 'alpine',
    name: 'Alpine.js',
    category: 'ui framework',
    rule: (s) => {
      const v = str(s.probes.alpine);
      return v ? verified(v, [{ source: 'global', pointer: 'window.Alpine.version' }]) : null;
    },
  },
  {
    id: 'tailwind',
    name: 'Tailwind CSS',
    category: 'css',
    rule: (s) => {
      const n = Number(s.probes.utilityClassHits ?? 0);
      return n >= 40
        ? inferred(
            null,
            [{ source: 'dom', pointer: 'class attributes', excerpt: `${n} utility classes like flex, px-4, text-sm` }],
            'many elements use Tailwind-style utility class names',
          )
        : null;
    },
  },
  {
    id: 'vite',
    name: 'Vite',
    category: 'build tool',
    rule: (s) => {
      const u = urlMatch(s, /\/@vite\/client/);
      if (u) return verified(null, [{ source: 'script-url', pointer: u.url }]);
      const m = s.scripts.find((x) => /\/assets\/[\w-]+-[\w-]{8}\.js$/.test(x));
      return m ? inferred(null, [{ source: 'script-url', pointer: m }], 'the entry script is /assets/<name>-<hash>.js, the Vite build naming') : null;
    },
  },
  {
    id: 'vercel',
    name: 'Vercel',
    category: 'hosting',
    rule: (s) => {
      const ev: Evidence[] = [];
      if (/vercel/i.test(s.documentHeaders.server ?? '')) ev.push({ source: 'header', pointer: 'server', excerpt: s.documentHeaders.server });
      if (s.documentHeaders['x-vercel-id']) ev.push({ source: 'header', pointer: 'x-vercel-id' });
      return ev.length ? verified(null, ev) : null;
    },
  },
  {
    id: 'netlify',
    name: 'Netlify',
    category: 'hosting',
    rule: (s) =>
      /netlify/i.test(s.documentHeaders.server ?? '') || s.documentHeaders['x-nf-request-id']
        ? verified(null, [{ source: 'header', pointer: 'server / x-nf-request-id', excerpt: s.documentHeaders.server }])
        : null,
  },
  {
    id: 'cloudflare',
    name: 'Cloudflare',
    category: 'hosting',
    rule: (s) =>
      /cloudflare/i.test(s.documentHeaders.server ?? '') || s.documentHeaders['cf-ray']
        ? verified(null, [{ source: 'header', pointer: 'server / cf-ray', excerpt: s.documentHeaders.server }])
        : null,
  },
  {
    id: 'github-pages',
    name: 'GitHub Pages',
    category: 'hosting',
    rule: (s) =>
      /github\.com/i.test(s.documentHeaders.server ?? '') ? verified(null, [{ source: 'header', pointer: 'server', excerpt: s.documentHeaders.server }]) : null,
  },
  {
    id: 'sanity',
    name: 'Sanity',
    category: 'cms',
    rule: (s) => {
      const u = urlMatch(s, /([a-z0-9]+)\.(?:api|apicdn)\.sanity\.io|cdn\.sanity\.io/i);
      return u ? verified(null, [{ source: 'har', pointer: u.url.slice(0, 160) }]) : null;
    },
  },
  {
    id: 'google-analytics',
    name: 'Google Analytics / Tag Manager',
    category: 'analytics',
    rule: (s) => {
      const u = urlMatch(s, /googletagmanager\.com|google-analytics\.com/i);
      return u ? verified(null, [{ source: 'har', pointer: u.url.slice(0, 160) }]) : null;
    },
  },
  {
    id: 'vercel-analytics',
    name: 'Vercel Analytics',
    category: 'analytics',
    rule: (s) => {
      const u = urlMatch(s, /\/_vercel\/(insights|speed-insights)\//);
      return u ? verified(null, [{ source: 'har', pointer: u.url }]) : null;
    },
  },
];

/** the first bundle that carries a marker, with the URL a reader can check */
function bundleMarker(s: StackSignals, re: RegExp): { url: string } | null {
  for (const b of s.bundles ?? []) if (re.test(b.text)) return { url: b.url };
  return null;
}

const REVISION = /REVISION\s*=\s*["'](\d{2,3})["']/;

/**
 * What the page's own scripts say, read after the recording. Separate from [[detectStack]] because the design run sees the
 * first HTML and its markers, while a lazy chunk (igloo.inc's App3D with three.js inside) only arrives later: these rules
 * are the second read, on the bytes the site actually served, and each keeps the URL it was found in.
 */
export function bundleStack(bundles: Array<{ url: string; text: string }>): StackHit[] {
  const hits: StackHit[] = [];
  const find = (re: RegExp) => bundles.find((b) => re.test(b.text) || re.test(b.url));
  const rev = find(REVISION);
  if (rev) {
    const v = REVISION.exec(rev.text)?.[1] ?? null;
    hits.push({
      id: 'three',
      name: 'three.js',
      category: '3d / webgl',
      version: v ? `r${v}` : null,
      label: 'Verified',
      versionLabel: v ? 'Verified' : 'Unknown',
      evidence: [{ source: 'script-url', pointer: rev.url, excerpt: `three.js REVISION = "${v}"` }],
    });
  }
  const add = (id: string, name: string, category: Category, re: RegExp, excerpt: string) => {
    const b = find(re);
    if (!b) return;
    hits.push({
      id,
      name,
      category,
      version: null,
      label: 'Inferred',
      versionLabel: 'Unknown',
      evidence: [{ source: 'script-url', pointer: b.url, excerpt }],
      why: `the string was found in the script the site served (${excerpt}), not in a runtime marker`,
    });
  };
  add('r3f', 'React Three Fiber', '3d / webgl', /__r3f|@react-three\/fiber|react-three-fiber/, '__r3f / @react-three/fiber');
  add('svelte', 'Svelte', 'ui framework', /__svelte/, '__svelte');
  add('astro', 'Astro', 'meta-framework', /\/_astro\//, '/_astro/ asset paths');
  add('next', 'Next.js', 'meta-framework', /__NEXT_DATA__|__next_f|\/_next\/static\//, '__NEXT_DATA__ / __next_f / /_next/static/');
  add('react', 'React', 'ui framework', /react-dom|__REACT_DEVTOOLS_GLOBAL_HOOK__|react\.production/, 'react-dom');
  return hits;
}

/** Facts beat Likely: a runtime marker found by the design run wins over a string found in a bundle, and both evidences stay. */
export function mergeStack(base: StackHit[], extra: StackHit[]): StackHit[] {
  const out = [...base];
  for (const e of extra) {
    const i = out.findIndex((h) => h.id === e.id);
    if (i < 0) {
      out.push(e);
      continue;
    }
    const b = out[i];
    const evidence = [...b.evidence, ...e.evidence.filter((x) => !b.evidence.some((y) => y.pointer === x.pointer && y.excerpt === x.excerpt))];
    // a runtime marker found on the page is the stronger fact: it keeps its place and only gains the bundle's evidence
    out[i] =
      b.label === 'Verified'
        ? { ...b, evidence }
        : { ...e, evidence: [...e.evidence, ...b.evidence.filter((x) => !e.evidence.some((y) => y.pointer === x.pointer && y.excerpt === x.excerpt))] };
  }
  return out;
}

export function detectStack(s: StackSignals): StackHit[] {
  const hits: StackHit[] = [];
  for (const r of RULES) {
    try {
      const out = r.rule(s);
      if (out) hits.push({ id: r.id, name: r.name, category: r.category, ...out });
    } catch {
      /* one bad rule never breaks the report */
    }
  }
  // A WebGL page with shaders but no known engine: say so honestly.
  const engines = hits.filter((h) => h.category === '3d / webgl');
  if (!engines.length && (s.shaderCount ?? 0) > 0) {
    hits.push({
      id: 'webgl-unknown',
      name: 'WebGL (engine not identified)',
      category: '3d / webgl',
      version: null,
      label: 'Inferred',
      versionLabel: 'Unknown',
      evidence: [{ source: 'webgl', pointer: 'canvas.getContext / shaderSource', excerpt: `${s.contexts ?? 0} contexts, ${s.shaderCount ?? 0} shaders` }],
      why: 'the page compiled shaders, but no engine left a marker DEA knows (could be raw WebGL, OGL, regl, or a bundled engine)',
    });
  }
  return hits;
}

export function stackFacts(hits: StackHit[]): Fact[] {
  return hits.map((h) => ({
    key: `stack.${h.id}`,
    claim: `${h.name}${h.version ? ` ${h.version}` : ''} (${h.category})`,
    value: { name: h.name, version: h.version, category: h.category, versionLabel: h.versionLabel },
    label: h.label,
    evidence: h.evidence,
    ...(h.why ? { why: h.why } : {}),
  }));
}

// ---- Round 75: the stack a kit is written for, as data ------------------------------------------------

/** the kit shells DEA can write; `three` is the plain three.js page */
export type KitTarget = 'three' | 'react' | 'next' | 'framer';

export interface StackTarget {
  value: KitTarget;
  /** `auto` (DEA decided from the evidence) or `you (--to …)` */
  source: string;
  why: string;
  /** inside a react or next kit: what draws the scene, from the evidence */
  scene?: 'r3f' | 'three' | null;
  /** the signals disagree or are missing: the kit is a closest fit, not a match (chapter 13) */
  needsYourCall?: boolean;
}

export interface StackSignalLine {
  name: string;
  version: string | null;
  category: Category;
  label: Label;
  evidence: string[];
  why?: string;
}

export interface StackDoc {
  site: string;
  readAt: string;
  engine: StackSignalLine | null;
  ui: StackSignalLine | null;
  builder: StackSignalLine | null;
  hosting: StackSignalLine | null;
  target: StackTarget;
  versions: { three?: { site: string | null; kit: string | null; why: string } };
  signals: StackSignalLine[];
  notes: string[];
}

const ENGINE_IDS = ['three', 'pixi', 'babylon', 'spline', 'unicorn', 'webgl-unknown'];
const UI_IDS = ['react', 'vue', 'svelte', 'alpine', 'r3f'];
const BUILDER_IDS = ['next', 'nuxt', 'sveltekit', 'astro', 'webflow', 'framer', 'wordpress', 'shopify'];
const HOST_IDS = ['vercel', 'netlify', 'cloudflare', 'github-pages'];

const line = (h: StackHit): StackSignalLine => ({
  name: h.name,
  version: h.version,
  category: h.category,
  label: h.label,
  evidence: h.evidence.map((e) => `${e.pointer}${e.excerpt ? `: ${e.excerpt}` : ''}`),
  ...(h.why ? { why: h.why } : {}),
});

/**
 * Which kit shell the evidence asks for (chapter 13). Owner rule first: a framework only counts when it owns the page, so a
 * React widget on a three.js site does not make it a React site; the builder only counts when no UI framework owns the page.
 * It decides the shell only — it never changes what a pass does, and it never writes code for Svelte, Vue, Nuxt or Astro.
 */
export function chooseStackTarget(hits: StackHit[]): StackTarget {
  const has = (id: string) => hits.find((h) => h.id === id);
  const three = hits.find((h) => h.category === '3d / webgl' && /^three$|three\.js/i.test(h.name));
  const r3f = has('r3f');
  const react = has('react');
  const next = has('next');
  const framer = has('framer');
  const ui = hits.find((h) => h.category === 'ui framework' && h.id !== 'r3f');
  const builder = BUILDER_IDS.map(has).find(Boolean) ?? null;
  const scene: 'r3f' | 'three' = r3f ? 'r3f' : 'three';
  if (next)
    return {
      value: 'next',
      source: 'auto',
      scene: r3f ? 'r3f' : null,
      why: `Next.js is on the page${next.why ? ` (${next.why})` : ''}${r3f ? ', with a React Three Fiber scene' : react ? ', with a plain three.js scene' : ''}`,
    };
  if (react)
    return {
      value: 'react',
      source: 'auto',
      scene,
      why: `React runs on the page${r3f ? ', with React Three Fiber doing the 3D' : ', without R3F: the scene is mounted by hand'}${builder ? ` (built with ${builder.name}, for which DEA writes no code)` : ''}`,
    };
  if (three)
    return {
      value: 'three',
      source: 'auto',
      scene: null,
      why: `${three.name}${three.version ? ` ${three.version}` : ''}${ui ? `; the page also runs ${ui.name}, for which DEA writes no code, so the HTML ships as plain HTML` : builder ? `; ${builder.name} has no DEA kit, so the page HTML ships as plain HTML` : ', no UI framework'}`,
    };
  if (framer) return { value: 'framer', source: 'auto', scene: null, why: 'the page is made in Framer' };
  return {
    value: 'react',
    source: 'auto',
    scene: null,
    needsYourCall: true,
    why: 'no 3D engine and no UI framework was found: this is DEA default shell, not the site’s stack',
  };
}

/**
 * `--to auto` (the default since P3) and the explicit targets, in the one place both the CLI and extract resolve them.
 * `auto` reads the stack evidence: `three` → the plain three.js page (`vanilla` to the builder), `react`, `next`, `framer`.
 * When the evidence is missing or mixed, `chooseStackTarget` marks the pick as needing the user's call; DEA still writes
 * the closest shell, and the report says it is the closest shell, not the site's stack.
 */
export type RequestedTarget = KitTarget | 'auto';

export interface TargetChoice {
  /** what the kit is built as */
  target: 'vanilla' | 'react' | 'next' | 'framer';
  /** true when the shell came from the evidence rather than `--to` */
  auto: boolean;
  why: string;
  /** the evidence is missing or mixed: the shell is the closest fit (chapter 13) */
  needsYourCall: boolean;
  /** what the stack evidence picked, before the kit name (`three` for the three.js page) */
  picked: KitTarget;
}

/** `three` and `vanilla` are the same kit under two names (the builder calls it `vanilla`). */
export function kitNameOf(t: KitTarget): 'vanilla' | 'react' | 'next' | 'framer' {
  return t === 'three' ? 'vanilla' : t;
}

/** The kit shell a run builds: `--to auto` from the stack evidence, an explicit `--to` as given. */
export function resolveKitTarget(requested: RequestedTarget | string, hits: StackHit[]): TargetChoice {
  const r = String(requested ?? 'auto').toLowerCase();
  if (r === 'auto') {
    const picked = chooseStackTarget(hits);
    return { target: kitNameOf(picked.value), auto: true, why: picked.why, needsYourCall: Boolean(picked.needsYourCall), picked: picked.value };
  }
  const t = (r === 'three' || r === 'vanilla' ? 'three' : r) as KitTarget;
  if (!['three', 'react', 'next', 'framer'].includes(t)) throw new Error(`--to must be auto, react, next, three (vanilla) or framer (got ${requested})`);
  return { target: kitNameOf(t), auto: false, why: `you chose --to ${r}`, needsYourCall: false, picked: t };
}

/** The kit's three.js revision for a site revision: the editable rebuild needs r170 or newer (generate.ts). */
export function kitThreeRevision(siteRevision: string | null | undefined, rebuild: boolean): string | null {
  const n = Number(String(siteRevision ?? '').replace(/^r/, ''));
  if (!rebuild) return Number.isFinite(n) && n > 0 ? `r${n}` : null;
  return `r${Math.max(170, Number.isFinite(n) ? n : 0)}`;
}

export function stackDoc(o: {
  site: string;
  hits: StackHit[];
  target: StackTarget;
  /** the kit's three.js revision, and why it differs from the site's */
  kitThree?: string | null;
  readAt?: string;
}): StackDoc {
  const engine = ENGINE_IDS.map((id) => o.hits.find((h) => h.id === id)).find(Boolean) ?? null;
  const ui = UI_IDS.filter((id) => id !== 'r3f')
    .map((id) => o.hits.find((h) => h.id === id))
    .find(Boolean);
  const r3f = o.hits.find((h) => h.id === 'r3f') ?? null;
  const builder = BUILDER_IDS.map((id) => o.hits.find((h) => h.id === id)).find(Boolean) ?? null;
  const hosting = HOST_IDS.map((id) => o.hits.find((h) => h.id === id)).find(Boolean) ?? null;
  const siteThree = engine && engine.id === 'three' ? engine.version : null;
  const notes: string[] = [];
  if (r3f) notes.push(`React Three Fiber: ${r3f.label === 'Verified' ? 'its own marker on the scene objects' : 'the bundle names it'}.`);
  if (engine && engine.id === 'webgl-unknown') notes.push('WebGL ran, but no engine left a marker DEA knows: the kit cannot claim one.');
  if (!o.hits.length) notes.push('Nothing recognisable was found: stack.md says so rather than guessing a framework.');
  const versions: StackDoc['versions'] = {};
  if (siteThree || o.kitThree) {
    versions.three = {
      site: siteThree,
      kit: o.kitThree ?? siteThree,
      why: o.kitThree && o.kitThree !== siteThree ? 'the editable rebuild needs three.js r170 or newer' : 'the kit uses the site’s own revision',
    };
  }
  return {
    site: o.site,
    readAt: o.readAt ?? new Date().toISOString(),
    engine: engine ? line(engine) : null,
    ui: ui ? line(ui) : null,
    builder: builder ? line(builder) : null,
    hosting: hosting ? line(hosting) : null,
    target: o.target,
    versions,
    signals: o.hits
      .filter((h) => h.id !== 'three' || h === engine)
      .sort((a, b) => (a.label === b.label ? 0 : a.label === 'Verified' ? -1 : 1))
      .map(line),
    notes,
  };
}

/** report/stack.md: the same facts as the CLI prints, with the evidence behind each one. */
export function stackMd(doc: StackDoc): string {
  const host = (() => {
    try {
      return new URL(doc.site).host;
    } catch {
      return doc.site;
    }
  })();
  const L: string[] = [
    `# Stack: ${host}`,
    '',
    `Read after the recording on ${doc.readAt.slice(0, 10)}, so the chunks the page loads late count (a three.js build that arrives after the first paint is only in them).`,
    '✔ Verified = a marker the library makes itself. ≈ Inferred = a name or a string that usually means it.',
    '',
    '| What | Found | Label | Evidence |',
    '|---|---|---|---|',
  ];
  const row = (what: string, s: StackSignalLine | null, empty: string) =>
    `| ${what} | ${s ? `${s.name}${s.version ? ` ${s.version}` : ''}` : empty} | ${s ? (s.label === 'Verified' ? '✔ Verified' : s.label === 'Inferred' ? '≈ Inferred' : '– unknown') : '–'} | ${s ? s.evidence.slice(0, 3).join('<br>') : ''} |`;
  L.push(
    row('3D engine', doc.engine, 'none found'),
    row('UI framework', doc.ui, 'none found'),
    row('Builder / meta-framework', doc.builder, 'none found'),
    row('Hosting', doc.hosting, 'not seen'),
  );
  L.push('', '## The kit this calls for', '');
  L.push(`**\`--to ${doc.target.value}\`** (${doc.target.source})${doc.target.scene ? `, scene: ${doc.target.scene}` : ''}. ${doc.target.why}.`);
  if (doc.target.needsYourCall) L.push('', 'The signals are mixed or missing: this is the closest shell, not a match. Set `--to` to choose.');
  if (doc.versions.three)
    L.push(
      `three.js in the kit: ${doc.versions.three.kit ?? 'not written'}${doc.versions.three.site ? ` (the site runs ${doc.versions.three.site})` : ''} — ${doc.versions.three.why}.`,
    );
  if (doc.signals.length) {
    L.push('', '## Every signal', '', '| Library | Category | Label | Why it counts |', '|---|---|---|---|');
    for (const s of doc.signals)
      L.push(
        `| ${s.name}${s.version ? ` ${s.version}` : ''} | ${s.category} | ${s.label === 'Verified' ? '✔ Verified' : s.label === 'Inferred' ? '≈ Inferred' : '–'} | ${s.evidence[0] ?? ''}${s.why ? ` — ${s.why}` : ''} |`,
      );
  }
  if (doc.notes.length) L.push('', ...doc.notes.map((n) => `- ${n}`));
  L.push('', 'Written by DEA. The stack decides which shell holds the site’s captured passes; it never changes what a pass does.');
  return `${L.join('\n')}\n`;
}

/** one line for the CLI summary and extract.md */
export function stackLine(doc: StackDoc): string {
  const what =
    [doc.engine, doc.ui, doc.builder]
      .filter((s): s is StackSignalLine => Boolean(s))
      .map((s) => `${s.name}${s.version ? ` ${s.version}` : ''}${s.label === 'Inferred' ? ' (≈)' : ''}`)
      .join(', ') || 'nothing recognised';
  return `stack: ${what} → --to ${doc.target.value}${doc.target.source === 'auto' ? '' : ` (${doc.target.source})`}${doc.target.needsYourCall ? ' · needs your call' : ''} (kit/stack.json, report/stack.md)`;
}

export const KNOWN_TECH = RULES.map((r) => r.name);
