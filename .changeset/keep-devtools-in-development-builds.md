---
'@tanstack/devtools-vite': patch
---

Keep the devtools in development builds, such as a service worker that the dev server builds to render pages. They were missing in its HTML, so React reported a hydration error for every page. `vite build` still removes them in every mode, unless you run it with `NODE_ENV=development` in your shell and a mode other than `production`.
