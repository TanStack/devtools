<script lang="ts">
  import { TanstackQueryDevtoolsPanel } from '@tanstack/query-devtools'
  import { onlineManager } from '@tanstack/svelte-query'
  import { onMount } from 'svelte'
  import type { QueryClient } from '@tanstack/svelte-query'

  // `@tanstack/svelte-query-devtools` only has the floating devtools, so this
  // wraps the framework-agnostic panel that the other adapters use.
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
