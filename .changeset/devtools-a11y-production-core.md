---
'@tanstack/devtools-a11y': patch
---

Mount the real accessibility core from the `react/production`, `solid/production` and `angular/production` entries. They imported `../../core`, which swaps in the no-op core whenever `NODE_ENV` is not `development`, so the A11y panel rendered empty in production builds.
