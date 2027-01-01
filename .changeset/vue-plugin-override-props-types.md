---
'@tanstack/devtools-utils': patch
---

Accept the plugin props in the types of the plugins that `createVuePlugin` returns. `Plugin({ label: 'x', theme: 'dark' })` was rejected, although `theme`, `devtoolsOpen` and `visible` override what the devtools pass. They are now optional when the component declares them, also with an explicit type argument, and a plugin prop typed narrower than what the devtools pass, such as `theme: 'dark'`, stays required. `Plugin()` can be called without an argument when no prop is required.
