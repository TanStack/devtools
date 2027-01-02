---
'@tanstack/vue-devtools': patch
---

Declare `vue` as a peer dependency. The published code imports `vue` without declaring it, so the import failed in installs that do not hoist dependencies, and could load another version of Vue than the app in a monorepo with several versions.
