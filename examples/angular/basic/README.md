# Basic

The TanStack Query panel inside TanStack Devtools, in an app that lists posts and shows the one you select.

- `src/app/app.config.ts` provides the `QueryClient`.
- `src/app/posts.ts` and `src/app/post.ts` fetch the data with `injectQuery`.
- `src/app/devtools/query-devtools-panel.ts` renders the Query panel with `injectDevtoolsPanel`.
- `src/app/app.ts` passes the panel to `<tanstack-devtools>` as a plugin.

Run the example from the repository root:

```sh
pnpm --filter @tanstack/devtools-example-angular-basic start
```

The Query panel is only included in development builds.
