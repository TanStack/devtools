<script lang="ts">
  import type { Component } from 'svelte'

  // Mirrors how `@tanstack/svelte-devtools` hosts a plugin pane: the component
  // stays mounted and only its props are replaced when the core re-renders.
  interface Props {
    component: Component<any>
    componentProps: Record<string, unknown>
  }

  let { component: CurrentComponent, componentProps }: Props = $props()

  export function update(nextProps: Record<string, unknown>) {
    componentProps = nextProps
  }
</script>

<CurrentComponent {...componentProps} />
