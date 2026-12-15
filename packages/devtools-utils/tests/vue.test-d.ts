import { describe, expectTypeOf, it } from 'vitest'
import { createVuePanel, createVuePlugin } from '../src/vue'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'
import type { DefineComponent } from 'vue'
import type { DevtoolsPanelProps } from '../src/vue'

interface CustomProps extends DevtoolsPanelProps {
  extra: string
}

class CoreClass {
  constructor(_props: CustomProps) {}
  mount(_el: HTMLElement, _props?: TanStackDevtoolsPluginProps) {}
  unmount() {}
}

// A component created with `defineComponent` does not match the
// `DefineComponent<TComponentProps, {}, unknown>` parameter, so declare one
declare const Component: DefineComponent<{ extra: string }, {}, unknown>

describe('createVuePanel', () => {
  it('should infer the devtools props from the core class constructor', () => {
    const [Panel, NoOpPanel] = createVuePanel(CoreClass)

    expectTypeOf(Panel).toEqualTypeOf<
      DefineComponent<{
        theme?: DevtoolsPanelProps['theme']
        devtoolsProps: CustomProps
      }>
    >()
    expectTypeOf(NoOpPanel).toEqualTypeOf<typeof Panel>()
  })
})

describe('createVuePlugin', () => {
  it('should infer the plugin props from the component', () => {
    const [Plugin, NoOpPlugin] = createVuePlugin('Test', Component)

    expectTypeOf(Plugin).parameter(0).toEqualTypeOf<{ extra: string }>()
    expectTypeOf(NoOpPlugin).parameter(0).toEqualTypeOf<{ extra: string }>()
  })
})
