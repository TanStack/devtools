---
'@tanstack/devtools-bundler-core': patch
---

Keep the line break after a devtools element that is replaced with `null` when devtools are removed from a production build, so code without semicolons stays valid.
