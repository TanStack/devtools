---
'@tanstack/devtools-utils': patch
---

The `Component` of `createReactPlugin` and `createPreactPlugin` can now return every value that React or Preact can render, such as `null` or a string. It could only return an element before.
