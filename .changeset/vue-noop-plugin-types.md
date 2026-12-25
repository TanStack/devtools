---
'@tanstack/devtools-utils': patch
---

Type the no-op plugin returned by `createVuePlugin` the same as the real plugin, so entries that switch between them keep a single type that `@tanstack/vue-devtools` accepts. The no-op plugin now renders a component that renders nothing instead of `Fragment`, which is not a Vue `Component`, and the `component` of both plugins is now typed as `Component` instead of the given component type.
