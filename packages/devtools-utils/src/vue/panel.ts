import { defineComponent, h, onMounted, onUnmounted, ref, watch } from 'vue'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'
import type { DefineComponent } from 'vue'

export interface DevtoolsPanelProps extends TanStackDevtoolsPluginProps {}

export function createVuePanel<
  TComponentProps extends DevtoolsPanelProps,
  TCoreDevtoolsClass extends {
    mount: (el: HTMLElement, props?: TanStackDevtoolsPluginProps) => void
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
        const devtoolsProps = config.devtoolsProps as TComponentProps
        const instance = new CoreClass(devtoolsProps)

        if (devToolRef.value) {
          instance.mount(devToolRef.value, devtoolsProps)
          devtools = instance
        }
      }

      onMounted(mount)

      // The host passes a new 'devtoolsProps' object on every render, so
      // re-mount only when a value such as 'theme' or 'devtoolsOpen' changes.
      watch(
        () => config.devtoolsProps,
        (next, prev) => {
          if (!devtools || isShallowEqual(next, prev)) return
          devtools.unmount()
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

function isShallowEqual(a: unknown, b: unknown) {
  if (Object.is(a, b)) return true
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false
  const aRecord = a as Record<string, unknown>
  const bRecord = b as Record<string, unknown>
  const aKeys = Object.keys(aRecord)
  return (
    aKeys.length === Object.keys(bRecord).length &&
    aKeys.every((key) => Object.is(aRecord[key], bRecord[key]))
  )
}
