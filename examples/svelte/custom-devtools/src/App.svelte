<script lang="ts">
  import { TanStackDevtools } from '@tanstack/svelte-devtools'
  import CustomDevtoolsPanel from './CustomDevtoolsPanel.svelte'
  import { createCounter } from './counter.svelte.ts'
  import type { TanStackDevtoolsSveltePlugin } from '@tanstack/svelte-devtools'

  const counter = createCounter()

  const plugins: Array<TanStackDevtoolsSveltePlugin> = [
    {
      name: 'Custom devtools',
      component: CustomDevtoolsPanel,
    },
  ]
</script>

<h1>Custom plugins</h1>
<h2>Count: {counter.count}</h2>
<div class="actions">
  <button type="button" onclick={counter.increment}>+ increase</button>
  <button type="button" onclick={counter.decrement}>− decrease</button>
</div>

<TanStackDevtools eventBusConfig={{ debug: true }} {plugins} />

<style>
  .actions {
    display: flex;
    gap: 4px;
  }
</style>
