# TanStack Devtools Preact A11y Devtools Example

A page with intentional accessibility issues, to try the accessibility plugin of the Preact devtools.

## How it works

- `src/index.tsx` adds `a11yDevtoolsPlugin()` from `@tanstack/devtools-a11y/preact` to the `plugins` of `TanStackDevtools`.
- `src/App.tsx` renders elements with issues, such as an image without alt text, next to accessible versions of them.
- Open the devtools and click "Run Audit" to list the issues and highlight them on the page.

## Run

From the root of the repository:

```bash
pnpm install
pnpm --filter "@tanstack/devtools-example-preact-a11y-devtools^..." build
pnpm --filter @tanstack/devtools-example-preact-a11y-devtools dev
```

Then open http://localhost:3002.
