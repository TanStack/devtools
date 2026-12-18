---
'@tanstack/devtools-utils': patch
---

Mount the core devtools of `createVuePanel` with its `devtoolsProps`, the props `@tanstack/vue-devtools` passes, so `theme` and `devtoolsOpen` reach `mount` like in the other adapters. It was mounted with a `props` prop that nothing passes, so it always received `undefined`. The `props` prop is removed, and the returned components no longer declare a `theme` prop that was never read.
