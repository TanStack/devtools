---
'@tanstack/devtools-utils': patch
---

`createReactPanel` no longer touches the core devtools when a re-render passes a new props object with the same values. Only a change of a panel prop value reaches the core.
