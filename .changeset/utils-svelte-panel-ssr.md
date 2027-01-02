---
'@tanstack/devtools-utils': patch
---

Render the panels of `createSveltePanel` on the server. They threw there, because `@tanstack/devtools-utils/svelte` only had a browser build. It now has a server build too, which needs Svelte 5.39 or later to render a panel: the panel renders an empty element, and the devtools core is mounted into it after hydration, as in the other frameworks.
