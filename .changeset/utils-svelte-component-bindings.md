---
'@tanstack/devtools-utils': patch
---

Type the components of `createSveltePanel` and `createSveltePlugin` without bindings, like the ones of `.svelte` files. The declarations of a package that exports such a panel or plugin failed to type check with `skipLibCheck: false` (TS2344).
