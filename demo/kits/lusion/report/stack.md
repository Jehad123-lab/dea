# Stack: lusion.co

Read after the recording on 2026-12-03, so the chunks the page loads late count (a three.js build that arrives after the first paint is only in them).
✔ Verified = a marker the library makes itself. ≈ Inferred = a name or a string that usually means it.

| What | Found | Label | Evidence |
|---|---|---|---|
| 3D engine | three.js r158 | ✔ Verified | window.__THREE__: 158 |
| UI framework | none found | – |  |
| Builder / meta-framework | Astro | ≈ Inferred | https://lusion.co/_astro/hoisted.CUO_IjfL.js |
| Hosting | Netlify | ✔ Verified | server / x-nf-request-id: Netlify |

## The kit this calls for

**`--to react`** (you (--to react)). you chose the react shell; the site's own evidence reads three.
three.js in the kit: r170 (the site runs r158) — the editable rebuild needs three.js r170 or newer.

## Every signal

| Library | Category | Label | Why it counts |
|---|---|---|---|
| three.js r158 | 3d / webgl | ✔ Verified | window.__THREE__: 158 |
| Netlify | hosting | ✔ Verified | server / x-nf-request-id: Netlify |
| Google Analytics / Tag Manager | analytics | ✔ Verified | https://www.googletagmanager.com/gtag/js?id=G-W2XC5XK9QJ |
| Astro | meta-framework | ≈ Inferred | https://lusion.co/_astro/hoisted.CUO_IjfL.js — assets are served from /_astro/, the folder an Astro build writes |

Written by DEA. The stack decides which shell holds the site’s captured passes; it never changes what a pass does.
