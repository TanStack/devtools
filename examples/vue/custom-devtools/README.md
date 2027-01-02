# TanStack Devtools Vue Custom Devtools Example

A counter that sends its state and history to a custom devtools panel.

## How it works

- `src/eventClient.ts` defines the `EventClient` and the type of its `counter-state` event.
- `src/counter.ts` keeps the count in a `ref` and emits `counter-state` on each change.
- `src/CustomDevtoolsPanel.vue` subscribes in `onMounted` and removes the listener in `onUnmounted`.
- `src/App.vue` adds the panel to the `plugins` of `TanStackDevtools`.

## Run

From the root of the repository:

```bash
pnpm install
pnpm --filter "@tanstack/devtools-example-vue-custom-devtools^..." build
pnpm --filter @tanstack/devtools-example-vue-custom-devtools dev
```

Then open http://localhost:3001.
