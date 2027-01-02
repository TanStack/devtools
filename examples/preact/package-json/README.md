# Preact Package.json example

Run the example from the repository root:

```sh
pnpm --filter @tanstack/devtools-example-preact-package-json dev
```

The custom panel uses `devtoolsEventClient` from `@tanstack/devtools-client` to read this example's `package.json` and its outdated dependencies from the Vite plugin. The upgrade buttons only emit events. No bundler plugin handles them yet, so they do not change `package.json`.
