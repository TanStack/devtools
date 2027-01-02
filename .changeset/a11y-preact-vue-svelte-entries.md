---
'@tanstack/devtools-a11y': minor
---

Add the `@tanstack/devtools-a11y/preact`, `@tanstack/devtools-a11y/vue` and `@tanstack/devtools-a11y/svelte` entries, each with a `/production` version. They export `A11yDevtoolsPanel` and `a11yDevtoolsPlugin` like the React, Solid and Angular entries, and work with `@tanstack/preact-devtools`, `@tanstack/vue-devtools` and `@tanstack/svelte-devtools`. `svelte` is now an optional peer dependency, like `preact` and `vue`.
