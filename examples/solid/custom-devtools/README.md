# TanStack Devtools Solid Custom Devtools Example

A counter that sends its state and history to a custom devtools panel.

## How it works

- `src/eventClient.ts` defines the `EventClient` and the type of its `counter-state` event.
- `src/counter.ts` keeps the count in a signal and emits `counter-state` on each change.
- `src/CustomDevtoolsPanel.tsx` subscribes when it is created and removes the listener in `onCleanup`.
- `src/index.tsx` adds the panel to the `plugins` of `TanStackDevtools`.

## Run

From the root of the repository:

```bash
pnpm install
pnpm --filter "@tanstack/devtools-example-solid-custom-devtools^..." build
pnpm --filter @tanstack/devtools-example-solid-custom-devtools dev
```

Then open http://localhost:3001.
