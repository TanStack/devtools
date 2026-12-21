---
'@tanstack/devtools-utils': patch
---

`createSveltePanel` passes changed props to the core's `update()` method in place instead of mounting a new core, so its panel keeps its state, such as the result of an a11y audit.
