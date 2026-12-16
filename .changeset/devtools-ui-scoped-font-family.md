---
'@tanstack/devtools-ui': patch
---

Give the bundled devtools fonts their own family names (`TanStack Devtools Inter` and `TanStack Devtools Bricolage Grotesque`) so the global `@font-face` rules no longer override the host app's own `Inter` or `Bricolage Grotesque`.
