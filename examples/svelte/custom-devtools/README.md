# TanStack Devtools Svelte Custom Devtools Example

A counter that sends its state and history to a custom devtools panel.

## How it works

- `src/eventClient.ts` defines the `EventClient` and the type of its `counter-state` event.
- `src/counter.svelte.ts` keeps the count in `$state` and emits `counter-state` on each change.
- `src/CustomDevtoolsPanel.svelte` subscribes in `onMount`, which also removes the listener when the panel closes.
- `src/App.svelte` adds the panel to the `plugins` of `TanStackDevtools`.

## Run

From the root of the repository:

```bash
pnpm install
pnpm --filter "@tanstack/devtools-example-svelte-custom-devtools^..." build
pnpm --filter @tanstack/devtools-example-svelte-custom-devtools dev
```

Then open http://localhost:3001.
