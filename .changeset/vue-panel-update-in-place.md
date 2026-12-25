---
'@tanstack/devtools-utils': patch
---

Pass new `devtoolsProps` values to the core devtools of `createVuePanel` with its `update()` method instead of re-mounting it, so the panel keeps its state, such as an audit result, when `theme` or `devtoolsOpen` changes. It still re-mounts the core when the core has no `update()`, `update()` returns `false`, or the last mount failed.
