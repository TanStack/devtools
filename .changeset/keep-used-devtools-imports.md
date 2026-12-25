---
'@tanstack/devtools-bundler-core': patch
---

Keep devtools imports that are still used outside the removed JSX when devtools are removed from a production build, so apps such as Vue with `<script setup lang="ts">` no longer fail with a `ReferenceError`.
