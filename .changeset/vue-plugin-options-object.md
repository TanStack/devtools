---
'@tanstack/devtools-utils': minor
---

Accept an options object in `createVuePlugin`, as in `createVuePlugin({ name: 'My Store', id: 'my-store', defaultOpen: true, Component: MyStorePanel })`, like the other plugin factories. Both returned plugins keep `id` and `defaultOpen`. `createVuePlugin(name, component)` works as before.
