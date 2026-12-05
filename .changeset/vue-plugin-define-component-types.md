---
'@tanstack/devtools-utils': patch
---

Accept any Vue component in `createVuePlugin`, including components created with `defineComponent` (both the props options form and the generic setup function form), and infer the props of the returned `Plugin` and `NoOpPlugin` from the props a parent can pass to it. Props with a default value and the `theme` and `devtoolsOpen` props passed by `@tanstack/vue-devtools` are optional, and for a component with a `devtoolsProps` prop, such as one created with `createVuePanel`, the props it expects there are required. Before this fix, only a value typed exactly as `DefineComponent<Props, {}, unknown>` was accepted, and its props options were used as is. The type parameter is now the component instead of its props.
