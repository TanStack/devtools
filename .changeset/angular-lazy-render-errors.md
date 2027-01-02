---
'@tanstack/angular-devtools': patch
---

Try a plugin pane again when the component that its `render` function returned or loaded threw in its first render. Such a pane stayed empty, even after the plugin switched to a `render` function for another component, and the error became an unhandled promise rejection. It is now logged and handled like a `render` function that rejects: the partly mounted component is removed, and the next render of the pane calls `render` again. Effects that a functional `render` creates are now destroyed with its pane, so they don't add up when it is called again.
