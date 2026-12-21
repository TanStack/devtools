---
'@tanstack/devtools-utils': minor
---

Cores built with `constructCoreClass` now have an `update(props)` method. It passes new props such as `theme` or `devtoolsOpen` to the mounted panel in place, so the panel keeps its state. It returns `false` when the core is not mounted, or its last mount or the panel failed to load.
