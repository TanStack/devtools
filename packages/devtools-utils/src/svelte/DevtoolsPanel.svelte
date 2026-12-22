<script lang="ts">
  import { untrack } from 'svelte'
  import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'

  interface Core {
    mount: (el: HTMLElement, props: TanStackDevtoolsPluginProps) => void
    unmount: () => void
    update?: (props: TanStackDevtoolsPluginProps) => boolean | void
  }

  interface Props {
    CoreClass: new () => Core
    pluginProps: TanStackDevtoolsPluginProps
  }

  let { CoreClass, pluginProps }: Props = $props()

  let hostEl: HTMLDivElement

  // The host keeps this component mounted and only swaps its props when the
  // core re-renders the pane, often with a new object holding the same values.
  // Keep the previous object unless a value changed, so the core is updated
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

  let instance: Core | undefined
  let mountedProps: TanStackDevtoolsPluginProps | undefined

  function mountCore(nextProps: TanStackDevtoolsPluginProps) {
    mountedProps = nextProps
    instance = new CoreClass()
    instance.mount(hostEl, nextProps)
  }

  // Mount once, without tracking the props, so a prop change does not tear
  // down the core and the state of its panel.
  $effect(() => {
    untrack(() => mountCore(coreProps))

    return () => {
      instance?.unmount()
      instance = undefined
    }
  })

  // Pass changed props to the mounted core in place. A core without `update`,
  // or one whose `update` returns `false` (for example when its last mount
  // failed), is replaced by a new core mounted with the new props.
  $effect(() => {
    const nextProps = coreProps
    untrack(() => {
      if (!instance || nextProps === mountedProps) return
      mountedProps = nextProps
      if (
        typeof instance.update === 'function' &&
        instance.update(nextProps) !== false
      ) {
        return
      }
      instance.unmount()
      // Drop the unmounted core first, so the cleanup does not unmount it
      // again when the core that replaces it fails to construct.
      instance = undefined
      mountCore(nextProps)
    })
  })
</script>

<div bind:this={hostEl} style="height: 100%"></div>
