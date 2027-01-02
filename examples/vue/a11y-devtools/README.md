# TanStack Devtools Vue A11y Devtools Example

A page with intentional accessibility issues, to try the accessibility plugin of the Vue devtools.

## How it works

- `src/App.vue` adds `a11yDevtoolsPlugin()` from `@tanstack/devtools-a11y/vue` to the `plugins` of `TanStackDevtools`.
- `src/App.vue` renders elements with issues, such as an image without alt text, next to accessible versions of them.
- Open the devtools and click "Run Audit" to list the issues and highlight them on the page.

## Run

From the root of the repository:

```bash
pnpm install
pnpm --filter "@tanstack/devtools-example-vue-a11y-devtools^..." build
pnpm --filter @tanstack/devtools-example-vue-a11y-devtools dev
```

Then open http://localhost:3002.
