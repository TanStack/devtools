# TanStack Devtools Svelte Basic Example

Shows the TanStack Query panel as a plugin of the Svelte devtools.

## How it works

- `src/App.svelte` creates the `QueryClient` and passes the plugin to `TanStackDevtools`. Plugins are mounted outside of the app, so the client is passed through the `props` of the plugin.
- `src/QueryDevtoolsPanel.svelte` wraps the panel of `@tanstack/query-devtools`, because `@tanstack/svelte-query-devtools` does not export a panel. It follows the `theme` that the devtools pass to each plugin.
- `src/Posts.svelte` and `src/Post.svelte` fetch a list and a single post with `createQuery`, so you can watch the queries in the panel.

## Run

From the root of the repository:

```bash
pnpm install
pnpm --filter "@tanstack/devtools-example-svelte-basic^..." build
pnpm --filter @tanstack/devtools-example-svelte-basic dev
```

Then open http://localhost:3005.
