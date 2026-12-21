---
'@tanstack/devtools-utils': patch
---

`createPreactPanel` no longer remounts the core devtools when it re-renders with a new props object holding the same values. A changed prop value, such as `theme`, still remounts the core with the new props.
