---
'@tanstack/devtools': patch
---

Call the optional `destroyTitle` hook when the plugin strip removes a heading so adapters can unmount custom titles when a pane opens. Report title cleanup errors without interrupting shutdown and allow the core to remount after a disposal error.
