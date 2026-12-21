import { defineComponent, h, onMounted, onUnmounted, ref, watch } from 'vue'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'
import type { DefineComponent } from 'vue'

export interface DevtoolsPanelProps extends TanStackDevtoolsPluginProps {}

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
