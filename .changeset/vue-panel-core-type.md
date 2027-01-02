---
'@tanstack/devtools-utils': patch
---

Accept a core devtools whose `mount` requires its props in the types of `createVuePanel`, like in the other adapters. A core created with `constructCoreClass` was a type error, although it works at runtime.
