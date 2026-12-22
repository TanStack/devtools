---
'@tanstack/devtools-utils': patch
---

`createPreactPanel` now passes changed prop values, such as `theme`, to the mounted core with `update(props)` instead of re-mounting it, so the panel keeps its state. It still mounts a new core when the core has no `update` or `update` returns `false`.
