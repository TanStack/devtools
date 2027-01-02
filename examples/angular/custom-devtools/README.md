# Custom Devtools

A custom plugin for TanStack Devtools that shows the state and history of a counter.

- `src/app/devtools/eventClient.ts` defines the `EventClient` and the events it can emit.
- `src/app/counter.ts` emits a `counter-state` event each time the counter changes.
- `src/app/devtools/custom-devtools-panel.ts` listens for that event and renders the panel.
- `src/app/app.ts` passes the panel to `<tanstack-devtools>` as a plugin.

Run the example from the repository root:

```sh
pnpm --filter @tanstack/devtools-example-angular-custom-devtools start
```
