---
'@tanstack/devtools-bundler-core': patch
---

Remove imports of plugins used exclusively in the devtools `plugins` array (for example `plugins={[hotkeysDevtoolsPlugin()]}`) when stripping devtools from production builds. Preserve plugin imports still used by application code and retain the original import kinds in mixed declarations.

A `walk()` visitor can return `false` to skip the current node’s children. Other return values allow traversal to continue.
