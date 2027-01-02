<script lang="ts">
  import { onMount } from 'svelte'
  import { DevtoolsEventClient } from './eventClient.ts'

  // Each event replaces the whole value, so it does not need a deep proxy
  let counter = $state.raw<{ count: number; history: Array<number> }>()

  // subscribe to the emitted event, `on` returns the cleanup
  onMount(() =>
    DevtoolsEventClient.on('counter-state', (e) => {
      counter = e.payload
    }),
  )
</script>

<div>
  <div>counter state: {counter?.count}</div>
  <div>counter history: {JSON.stringify(counter?.history)}</div>
</div>
