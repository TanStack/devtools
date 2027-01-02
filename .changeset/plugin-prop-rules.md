---
'@tanstack/devtools-utils': patch
---

Check the plugin props (`theme`, `devtoolsOpen` and `visible`) by the same rules in the types of the plugins that all the factories return. In `createVuePlugin`, `createSveltePlugin` and `createAngularPlugin`, a plugin prop that is only covered by an index signature is now required when its type does not accept every value the devtools pass. For example, `Plugin()` is now an error for a Vue or Svelte component with `Record<string, string>` props, which would receive a boolean `devtoolsOpen`. In `createReactPlugin`, `createPreactPlugin` and `createSolidPlugin`, `Plugin()` is no longer an error for a component with `Record<string, never>` props, which takes no props.
