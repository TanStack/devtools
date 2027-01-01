---
'@tanstack/devtools-utils': patch
---

Accept props without the plugin props in the types of the plugins that `createSveltePlugin` returns. `Plugin({ label: 'x' })` no longer requires `theme` and `devtoolsOpen`, which the devtools already pass, while the custom props of the component stay required. A plugin prop typed narrower than what the devtools pass, such as `theme: 'dark'`, also stays required, since it must be overridden.
