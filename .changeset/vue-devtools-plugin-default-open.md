---
'@tanstack/vue-devtools': patch
---

Support `defaultOpen` in the plugins of `TanStackDevtools`, like in the other adapters. It was missing from `TanStackDevtoolsVuePlugin` and was not passed to the core, so a plugin with `defaultOpen: true` stayed closed unless it was the only one.
