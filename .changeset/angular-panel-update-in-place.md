---
'@tanstack/devtools-utils': patch
---

Pass new inputs to the core devtools of `createAngularPanel` in place with the core's `update`, so the core keeps its state, such as the result of an audit, when the devtools theme or open state changes. Only a core without `update`, or one whose `update` returns `false`, is unmounted and a new one is mounted with the new inputs.
