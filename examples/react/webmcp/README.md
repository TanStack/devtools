# React WebMCP example

Run the example from the repository root:

```sh
pnpm --filter @tanstack/devtools-example-react-webmcp dev
```

The page registers a tool with `registerDevtoolsTools` from `@tanstack/devtools-webmcp`, runs it, and removes it. It records the tool on `document.modelContext`, so it also works in a browser without WebMCP.

The root import registers tools only in development. In a production build, the page reports that the helper did not register a tool.
