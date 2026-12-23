---
'@tanstack/devtools': minor
---

Pass `visible` to a plugin's `render`. It is `false` while another tab in the same group is shown, which hides the pane without unmounting it, and `true` again when the plugin's tab is shown. `render` is called again when it changes. A plugin can use it to stop work that only makes sense on screen, such as overlays it draws on the host page.
