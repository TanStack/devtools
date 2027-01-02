---
title: TanStack Devtools Svelte Adapter
id: adapter
---

The Svelte adapter wraps `TanStackDevtoolsCore` in a Svelte 5 component, using Svelte's `mount()` and `unmount()` APIs to dynamically render plugins into the correct DOM containers managed by the devtools shell.

## Installation

```sh
npm install -D @tanstack/svelte-devtools
```

## Component Props

The `TanStackDevtools` component accepts the following props, defined by the `TanStackDevtoolsSvelteInit` interface:

| Prop | Type | Description |
| --- | --- | --- |
| `plugins` | `TanStackDevtoolsSveltePlugin[]` | Array of plugins to render inside the devtools panel. |
| `config` | `Partial<TanStackDevtoolsConfig>` | Configuration for the devtools shell. Sets the initial state on first load; afterwards settings are persisted in local storage. |
| `eventBusConfig` | `ClientEventBusConfig` | Configuration for the TanStack Devtools client event bus. |

## Plugin Type

Each plugin in the `plugins` array must conform to the `TanStackDevtoolsSveltePlugin` type:

```ts
type TanStackDevtoolsSveltePlugin = {
  id?: string
  component: Component<any>
  name: string | Component<any>
  props?: Record<string, any>
  defaultOpen?: boolean
}
```

| Field | Type | Description |
| --- | --- | --- |
| `id` | `string` (optional) | Unique identifier for the plugin. |
| `component` | `Component<any>` | The Svelte component to render as the plugin panel content. It receives the shared `theme`, `devtoolsOpen` and `visible` props. |
| `name` | `string \| Component<any>` | Display name for the tab title. A custom Svelte component receives `{ theme, devtoolsOpen, ...plugin.props }`, without `visible`. |
| `props` | `Record<string, any>` (optional) | Additional props merged with the shared plugin props when the component mounts. |
| `defaultOpen` | `boolean` (optional) | Whether this plugin tab should be open by default. |

## Key Difference from Other Frameworks

The Svelte adapter uses `component` (a Svelte component reference) instead of `render` (a JSX element) in plugin definitions. It passes `{ theme, devtoolsOpen, visible, ...plugin.props }` to the component through Svelte's `mount()` API.

When the core renders a plugin again, the adapter updates the existing Svelte host with the latest component and props. If the component identity is unchanged, its state and lifecycle remain intact. The adapter unmounts the host when the plugin is destroyed or the Devtools instance shuts down.

Because `mount()` renders plugins outside of your app's component tree, plugin components can't read context set by your app, such as the client from `QueryClientProvider`. Pass these values through `props`:

```svelte
<!-- Svelte: pass component reference + props -->
<script lang="ts">
  import { TanStackDevtools } from '@tanstack/svelte-devtools'
  import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query'
  import QueryDevtoolsPanel from './QueryDevtoolsPanel.svelte'

  const queryClient = new QueryClient()

  const plugins = [
    {
      name: 'Svelte Query',
      component: QueryDevtoolsPanel,
      props: { client: queryClient },
    },
  ]
</script>

<QueryClientProvider client={queryClient}>
  <!-- Your app content -->
</QueryClientProvider>
<TanStackDevtools {plugins} />
```

`QueryDevtoolsPanel.svelte` is a local component that wraps the panel from `@tanstack/query-devtools`. See [Basic setup](./basic-setup) for its code.

## Exports

The `@tanstack/svelte-devtools` package exports:

- **`TanStackDevtools`** -- The main Svelte component that renders the devtools panel.
- **`TanStackDevtoolsSveltePlugin`** (type) -- The type for plugin definitions.
- **`TanStackDevtoolsSvelteInit`** (type) -- The props interface for the `TanStackDevtools` component.

The package depends on `@tanstack/devtools` (the core package), which provides `TanStackDevtoolsCore`, `TanStackDevtoolsConfig`, `ClientEventBusConfig`, and other core utilities.
