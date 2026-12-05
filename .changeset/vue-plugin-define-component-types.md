---
'@tanstack/devtools-utils': patch
---

Accept components created with `defineComponent` in `createVuePlugin`, both the props options form and the generic setup function form, and infer the props of the returned `Plugin` and `NoOpPlugin` from them. Before this fix, only a value typed exactly as `DefineComponent<Props, {}, unknown>` (or a `.vue` file) was accepted.
