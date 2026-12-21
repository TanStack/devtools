---
'@tanstack/devtools-utils': patch
---

`createSveltePanel` now remounts the core devtools when a panel prop value changes, so `theme` and `devtoolsOpen` updates reach the core. Re-renders that pass the same values keep the core mounted.
