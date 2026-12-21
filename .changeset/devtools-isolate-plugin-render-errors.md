---
'@tanstack/devtools': patch
---

A plugin whose `render` or `name` callback throws no longer halts the devtools shell. The error is logged with a `[TanStack Devtools]` prefix, other plugins keep rendering, pane controls keep working, and the failed callback is tried again on the next render pass.
