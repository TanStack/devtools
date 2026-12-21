---
'@tanstack/solid-devtools': patch
---

`TanStackDevtools` now re-renders a plugin pane only when a render prop value changes. When the shell calls `render` again with a new props object that has the same values, for example after another plugin opens or closes, the pane and its state stay mounted.
