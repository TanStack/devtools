---
'@tanstack/devtools-utils': patch
---

Pass later changes to a value in `devtoolsProps` of `createVuePanel`, such as `theme` and `devtoolsOpen`, to the core devtools like in the React and Preact adapters. The core was mounted once and kept its first props. A new `devtoolsProps` object with the same values leaves the core as it is.
