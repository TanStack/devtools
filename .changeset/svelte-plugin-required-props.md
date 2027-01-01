---
'@tanstack/devtools-utils': patch
---

Reject `Plugin()` and `NoOpPlugin()` without an argument in the types of the plugins that `createSveltePlugin` returns when the component has required props, such as `label: string`. Leaving the argument out passed the type check, and the component then rendered without them. The argument stays optional when no prop is required.
