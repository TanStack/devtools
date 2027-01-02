---
'@tanstack/devtools-event-bus': patch
---

Serialize events that contain a cycle: a reference back to an enclosing object is written as `"[Circular]"` instead of making `JSON.stringify` throw.
