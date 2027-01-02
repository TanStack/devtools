---
'@tanstack/devtools-utils': minor
---

The plugins that `createReactPlugin`, `createPreactPlugin` and `createSolidPlugin` return now take custom props for the component, such as `Plugin({ label: 'x' })`. They are merged with the plugin props, and override the ones of the same name. Their type is inferred from `Component`: `theme`, `devtoolsOpen` and `visible` are optional unless the component does not accept every value the devtools pass, and calling `Plugin()` without arguments is an error when a prop is required.
