# Stack: www.igloo.inc

Read after the recording on 2026-12-03, so the chunks the page loads late count (a three.js build that arrives after the first paint is only in them).
✔ Verified = a marker the library makes itself. ≈ Inferred = a name or a string that usually means it.

| What | Found | Label | Evidence |
|---|---|---|---|
| 3D engine | three.js r165 | ✔ Verified | window.__THREE__: 165 |
| UI framework | none found | – |  |
| Builder / meta-framework | none found | – |  |
| Hosting | Vercel | ✔ Verified | x-vercel-id |

## The kit this calls for

**`--to react`** (you (--to react)). you chose the react shell; the site's own evidence reads three.
three.js in the kit: r170 (the site runs r165) — the editable rebuild needs three.js r170 or newer.

## Every signal

| Library | Category | Label | Why it counts |
|---|---|---|---|
| three.js r165 | 3d / webgl | ✔ Verified | window.__THREE__: 165 |
| GSAP 3.12.5 | animation | ✔ Verified | window.gsapVersions: ["3.12.5"] |
| Vercel | hosting | ✔ Verified | x-vercel-id |
| Cloudflare | hosting | ✔ Verified | server / cf-ray: cloudflare |
| Vite | build tool | ≈ Inferred | https://www.igloo.inc/assets/index-2e130bc1.js — the entry script is /assets/<name>-<hash>.js, the Vite build naming |

Written by DEA. The stack decides which shell holds the site’s captured passes; it never changes what a pass does.
