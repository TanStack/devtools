# Preact Package.json example

Run the example from the repository root:

```sh
pnpm --filter @tanstack/devtools-example-preact-package-json dev
```

The custom panel uses `devtoolsEventClient` from `@tanstack/devtools-client` to read this example's `package.json` and its outdated dependencies from the Vite plugin. The **Wanted** and **Latest** buttons ask the Vite plugin to upgrade a dependency, which changes `package.json`.
