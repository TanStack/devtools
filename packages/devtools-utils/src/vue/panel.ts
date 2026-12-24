import { defineComponent, h, onMounted, onUnmounted, ref, watch } from 'vue'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'
import type { DefineComponent } from 'vue'

/**
 * The props accepted by the panels of {@link createVuePanel}: the theme, and whether the devtools
 * and the pane are shown.
 */
export interface DevtoolsPanelProps extends TanStackDevtoolsPluginProps {}

/**
 * Creates a Vue component that mounts a class-based devtools core into a `<div>`, and unmounts it
 * with the component. The core gets the `devtoolsProps` prop, both in its constructor and in
 * `mount`.
 *
 * When a value in `devtoolsProps` changes, the props go to the `update` method of the core, which
 * keeps its state. A core without `update`, or one that returns `false` from it, is unmounted, and
 * a new one is mounted.
 * @param CoreClass - The class of the devtools core.
 * @returns The panel component, and a no-op component that renders nothing, for production.
 * @see {@link createVuePlugin} to turn the panel into a plugin.
 * @example
 * ```ts
 * import { createVuePanel, createVuePlugin } from '@tanstack/devtools-utils/vue'
 *
 * const [MyPanel, NoOpPanel] = createVuePanel(MyDevtoolsCore)
 *
 * const [MyPlugin, NoOpPlugin] = createVuePlugin('My Store', MyPanel)
 * ```
 */
export function createVuePanel<
  TComponentProps extends DevtoolsPanelProps,
  TCoreDevtoolsClass extends {
    mount: (el: HTMLElement, props?: TanStackDevtoolsPluginProps) => void
    update?: (props: TanStackDevtoolsPluginProps) => boolean | void
    unmount: () => void
  },
>(CoreClass: new (props: TComponentProps) => TCoreDevtoolsClass) {
  const props = {
    devtoolsProps: {
      type: Object as () => TComponentProps,
    },
  }

  const Panel = defineComponent({
    props,
    setup(config) {
      const devToolRef = ref<HTMLElement | null>(null)
      // Keep the core instance out of Vue's reactivity so methods that use
      // private fields are called on the instance itself, not a proxy.
      let devtools: TCoreDevtoolsClass | null = null

      /**
       * Creates a core with the current `devtoolsProps` and mounts it. If that throws, `devtools`
       * stays `null`, so the next change of the props tries again.
       */
      function mount() {
        const el = devToolRef.value
        if (!el) return

        const devtoolsProps = config.devtoolsProps as TComponentProps
        const instance = new CoreClass(devtoolsProps)
        instance.mount(el, devtoolsProps)
        devtools = instance
      }

      onMounted(mount)

      // Watch a shallow copy so a value changed in place on the same reactive
      // 'devtoolsProps' is tracked too. The host passes a new object on every
      // render, so act only when a value such as 'theme' or 'devtoolsOpen'
      // changes. Pass the new props to the mounted core in place so it keeps
      // its state. Re-mount when the core has no 'update', 'update' returns
      // 'false', or a failed mount left 'devtools' null.
      watch(
        () => ({ ...(config.devtoolsProps as TComponentProps | undefined) }),
        (next, prev) => {
          if (haveSameValues(prev, next)) return
          if (
            devtools &&
            typeof devtools.update === 'function' &&
            devtools.update(next as TComponentProps) !== false
          ) {
            return
          }
          devtools?.unmount()
          devtools = null
          mount()
        },
      )

      onUnmounted(() => {
        // Vue nulls template refs before 'onUnmounted' runs, so track the
        // mounted instance instead of checking 'devToolRef'.
        devtools?.unmount()
        devtools = null
      })

      return () => {
        return h('div', {
          style: { height: '100%' },
          ref: devToolRef,
        })
      }
    },
  })

  const NoOpPanel = defineComponent({
    props,
    setup() {
      return () => null
    },
  })

  return [Panel, NoOpPanel] as unknown as [
    DefineComponent<{ devtoolsProps: TComponentProps }>,
    DefineComponent<{ devtoolsProps: TComponentProps }>,
  ]
}

/**
 * Checks whether two objects have the same keys with identical values, compared with `Object.is`.
 * @param a - The previous props.
 * @param b - The next props.
 * @returns `true` if no value changed.
 */
function haveSameValues(a: object, b: object) {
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
