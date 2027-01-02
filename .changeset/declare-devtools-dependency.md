---
'@tanstack/devtools-a11y': patch
'@tanstack/devtools-utils': patch
---

Declare `@tanstack/devtools` as a dependency, since the published types import it. Without it, installs that do not hoist packages could not resolve the import, so `TanStackDevtoolsPluginProps` became `any` and the props of plugins, panels and `mount` were not checked.
