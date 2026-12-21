---
'@tanstack/devtools-utils': patch
---

Update the core devtools of `createAngularPanel` in place when a value in the panel's inputs changes, instead of unmounting it and mounting a new one. The panel now calls the core's `update` with the new inputs, so the core keeps its state, such as the result of an audit, when the devtools theme or open state changes. A core without `update`, or one whose `update` returns `false`, is still unmounted and a new one is mounted with the new inputs.
