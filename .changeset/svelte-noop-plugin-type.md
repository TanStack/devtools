---
'@tanstack/devtools-utils': patch
---

Type the no-op plugin returned by `createSveltePlugin` the same as the real plugin, with `component: Component<TComponentProps>`, so entries that switch between them in development and production keep a single type.
