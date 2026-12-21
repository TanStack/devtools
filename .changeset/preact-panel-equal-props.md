---
'@tanstack/devtools-utils': patch
---

`createPreactPanel` no longer does anything to the core devtools when it re-renders with a new props object holding the same values. Only a changed prop value, such as `theme`, is passed on to the core.
