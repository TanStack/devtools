---
'@tanstack/devtools-utils': patch
---

Unmount the core devtools when a Vue panel created with `createVuePanel` unmounts. Vue clears the panel's template ref before `onUnmounted` runs, so the ref check always failed and `unmount` was never called. The panel now tracks the mounted instance instead.
