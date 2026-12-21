---
'@tanstack/devtools-utils': patch
---

Re-mount the core devtools of `createVuePanel` when a value in its `devtoolsProps` changes, so later `theme` and `devtoolsOpen` changes reach the core like in the React and Preact adapters. It was mounted once and kept its first props. A new `devtoolsProps` object with the same values does not re-mount it.
