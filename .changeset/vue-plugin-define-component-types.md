---
'@tanstack/devtools-utils': minor
---

Accept Vue components created with `defineComponent` in `createVuePlugin` and infer the props callers must supply. Callers can omit props with defaults and props supplied by the devtools. Existing calls with an explicit props type still work.
