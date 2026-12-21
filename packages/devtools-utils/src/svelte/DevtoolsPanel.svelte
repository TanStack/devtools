<script lang="ts">
  import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'

  interface Props {
    CoreClass: new () => {
      mount: (el: HTMLElement, props: TanStackDevtoolsPluginProps) => void
      unmount: () => void
    }
    pluginProps: TanStackDevtoolsPluginProps
  }

  let { CoreClass, pluginProps }: Props = $props()

  let hostEl: HTMLDivElement

  // The host keeps this component mounted and only swaps its props when the
  // core re-renders the pane, often with a new object holding the same values.
  // Keep the previous object unless a value changed, so the core is remounted
  // only for real changes such as the theme or open state.
  let currentProps: TanStackDevtoolsPluginProps | undefined
  const coreProps = $derived.by(() => {
    const next = { ...pluginProps }
    if (currentProps && shallowEqual(currentProps, next)) return currentProps
    return (currentProps = next)
  })

  function shallowEqual(a: object, b: object) {
    const prev = a as Record<string, unknown>
    const next = b as Record<string, unknown>
    const keys = Object.keys(next)
    return (
      keys.length === Object.keys(prev).length &&
      keys.every(
        (key) => Object.hasOwn(prev, key) && Object.is(prev[key], next[key]),
      )
    )
  }

  $effect(() => {
    const instance = new CoreClass()
    instance.mount(hostEl, coreProps)

    return () => {
      instance.unmount()
    }
  })
</script>

<div bind:this={hostEl} style="height: 100%"></div>
