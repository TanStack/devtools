---
'@tanstack/devtools': patch
---

Call the optional `destroyTitle` hook when the plugin strip removes a heading so adapters can unmount custom titles when a pane opens. Report pane and title cleanup errors without interrupting shutdown. Dispose the shell even if stopping the event bus fails and allow the core to remount after a disposal error.
