---
'@tanstack/devtools-utils': patch
---

`createReactPanel` now remounts the core devtools only when a panel prop value changes. Re-renders that pass a new props object with the same values keep the core mounted.
