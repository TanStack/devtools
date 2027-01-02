---
title: Basic setup
id: basic-setup
---

TanStack Devtools provides you with an easy-to-use and modular client that allows you to compose multiple devtools into one easy-to-use panel.

## Setup

Install the [TanStack Devtools](https://www.npmjs.com/package/@tanstack/svelte-devtools) library. This will install the devtools core as well as provide you with the Svelte-specific adapter.

```bash
npm i -D @tanstack/svelte-devtools
```

Next, in the root of your application, import the `TanStackDevtools` component from `@tanstack/svelte-devtools` and add it to your template.

```svelte
<script lang="ts">
  import { TanStackDevtools } from '@tanstack/svelte-devtools'
</script>

<main>
  <!-- Your app content -->
</main>
<TanStackDevtools />
```

Import the desired devtools and provide them to the `TanStackDevtools` component via the `plugins` prop along with a label for the menu.

For example, to add the TanStack Query devtools, install `@tanstack/query-devtools` next to `@tanstack/svelte-query`. `@tanstack/svelte-query-devtools` only exports the floating devtools, so wrap the framework-agnostic panel in a component of your own:

```bash
npm i -D @tanstack/query-devtools
```

```svelte
<!-- QueryDevtoolsPanel.svelte -->
<script lang="ts">
  import { TanstackQueryDevtoolsPanel } from '@tanstack/query-devtools'
  import { onlineManager } from '@tanstack/svelte-query'
  import { onMount } from 'svelte'
  import type { QueryClient } from '@tanstack/svelte-query'

  interface Props {
    client: QueryClient
    // Passed by `TanStackDevtools`
    theme: 'light' | 'dark'
  }

  let { client, theme }: Props = $props()

  let container: HTMLDivElement
  let panel = $state.raw<TanstackQueryDevtoolsPanel>()

  onMount(() => {
    const instance = new TanstackQueryDevtoolsPanel({
      client,
      queryFlavor: 'Svelte Query',
      version: '5',
      onlineManager,
      theme,
    })
    instance.mount(container)
    panel = instance

    return () => instance.unmount()
  })

  $effect(() => {
    panel?.setTheme(theme)
  })
</script>

<div class="tsqd-parent-container" bind:this={container}></div>

<style>
  div {
    display: flex;
    flex-direction: column;
    height: 100%;
  }
</style>
```

Then pass the component to `plugins`, with the `QueryClient` in `props`:

```svelte
<!-- App.svelte -->
<script lang="ts">
  import { TanStackDevtools } from '@tanstack/svelte-devtools'
  import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query'
  import QueryDevtoolsPanel from './QueryDevtoolsPanel.svelte'
  import type { TanStackDevtoolsSveltePlugin } from '@tanstack/svelte-devtools'

  const queryClient = new QueryClient()

  const plugins: TanStackDevtoolsSveltePlugin[] = [
    {
      name: 'Svelte Query',
      component: QueryDevtoolsPanel,
      props: { client: queryClient },
    },
  ]
</script>

<QueryClientProvider client={queryClient}>
  <main>
    <!-- Your app content -->
  </main>
</QueryClientProvider>
<TanStackDevtools {plugins} />
```

> Note: Plugin components are mounted outside of your app's component tree, so they can't read its context. Calling `useQueryClient()` in a plugin component throws an error, even when `TanStackDevtools` is inside `QueryClientProvider`. Pass such values through the plugin's `props` instead.

> Note: The Svelte adapter uses `component` (a Svelte component reference) instead of `render` (a JSX element) in plugin definitions. Components receive the shared `theme`, `devtoolsOpen` and `visible` props. Additional values from the plugin's `props` field are merged into the same object when the component mounts.

Finally, add any additional configuration you desire to the `TanStackDevtools` component. More information can be found under the [TanStack Devtools Configuration](../../configuration) section.
