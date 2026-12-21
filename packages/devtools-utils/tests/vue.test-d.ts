import { describe, expectTypeOf, it } from 'vitest'
import { defineComponent } from 'vue'
import { createVuePanel, createVuePlugin } from '../src/vue'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'
import type { Component, DefineComponent, FunctionalComponent } from 'vue'
import type { DevtoolsPanelProps } from '../src/vue'

interface CustomProps extends DevtoolsPanelProps {
  extra: string
}

// Mirrors `TanStackDevtoolsVuePlugin` in `packages/vue-devtools/src/types.ts`.
type TanStackDevtoolsVuePlugin = {
  id?: string
  component: Component
  name: string | Component
  props?: Record<string, any>
}

class CoreClass {
  constructor(_props: CustomProps) {}
  mount(_el: HTMLElement, _props?: TanStackDevtoolsPluginProps) {}
  unmount() {}
}

describe('createVuePanel', () => {
  it('should infer the devtools props from the core class constructor', () => {
    const [Panel, NoOpPanel] = createVuePanel(CoreClass)

    expectTypeOf(Panel).toEqualTypeOf<
      DefineComponent<{
        devtoolsProps: CustomProps
      }>
    >()
    expectTypeOf(NoOpPanel).toEqualTypeOf<typeof Panel>()
  })

  it('should accept a core class with or without an `update` method', () => {
    class CoreClassWithUpdate extends CoreClass {
      update(_props: TanStackDevtoolsPluginProps) {
        return true
      }
    }

    expectTypeOf(createVuePanel(CoreClass)).toEqualTypeOf<
      ReturnType<typeof createVuePanel<CustomProps, CoreClass>>
    >()
    expectTypeOf(createVuePanel(CoreClassWithUpdate)).toEqualTypeOf<
      ReturnType<typeof createVuePanel<CustomProps, CoreClassWithUpdate>>
    >()
  })

  it('should reject a core class whose `update` does not take the plugin props', () => {
    class CoreClassWithInvalidUpdate extends CoreClass {
      update(_props: number) {
        return true
      }
    }

    // @ts-expect-error `update` must accept the plugin props
    createVuePanel(CoreClassWithInvalidUpdate)
  })
})

describe('createVuePlugin', () => {
  it('should infer the plugin props from the props options of the component', () => {
    const Component = defineComponent({
      props: { extra: { type: String, required: true } },
      setup: (props) => () => props.extra,
    })
    const [Plugin, NoOpPlugin] = createVuePlugin('Test', Component)

    expectTypeOf(Plugin).parameter(0).toEqualTypeOf<{ extra: string }>()
    expectTypeOf(NoOpPlugin).parameter(0).toEqualTypeOf<{ extra: string }>()
  })

  it('should infer the plugin props from the setup function of the component', () => {
    const Component = defineComponent<{ extra: string }>(
      (props) => () => props.extra,
    )
    const [Plugin, NoOpPlugin] = createVuePlugin('Test', Component)

    expectTypeOf(Plugin).parameter(0).toEqualTypeOf<{ extra: string }>()
    expectTypeOf(NoOpPlugin).parameter(0).toEqualTypeOf<{ extra: string }>()
  })

  it('should infer the plugin props from a component options object', () => {
    const Component = {
      props: {
        extra: { type: String, required: true as const },
        count: { type: Number, default: 0 },
      },
      render: () => null,
    }
    const [Plugin, NoOpPlugin] = createVuePlugin('Test', Component)

    expectTypeOf(Plugin).parameter(0).toEqualTypeOf<{
      extra: string
      count?: number
    }>()
    expectTypeOf(NoOpPlugin).parameter(0).toEqualTypeOf<{
      extra: string
      count?: number
    }>()
  })

  it('should infer the event listeners from the emits of a component options object', () => {
    const Component = {
      props: { extra: { type: String, required: true as const } },
      emits: { change: (_value: string) => true },
      render: () => null,
    }
    const [Plugin] = createVuePlugin('Test', Component)

    expectTypeOf(Plugin).parameter(0).toEqualTypeOf<{
      extra: string
      onChange?: ((_value: string) => any) | undefined
    }>()
  })

  it('should require the props of every member of a union of components', () => {
    const [Plugin] = createVuePlugin('Test', {} as Component<{ extra: string }>)

    expectTypeOf(Plugin).parameter(0).toEqualTypeOf<{ extra: string }>()
  })

  it('requires props for either possible component at runtime', () => {
    type A = FunctionalComponent<{ extra: string; a: string }>
    type B = FunctionalComponent<{ extra: string; b: number }>
    const [Plugin] = createVuePlugin('Test', {} as A | B)
    expectTypeOf(Plugin)
      .parameter(0)
      .toEqualTypeOf<{ extra: string; a: string; b: number }>()
  })

  it('keeps the explicit props type argument', () => {
    type Props = { extra: string }
    const component = {} as DefineComponent<Props, {}, unknown>
    const [Plugin] = createVuePlugin<Props>('Test', component)
    expectTypeOf(Plugin).parameter(0).toEqualTypeOf<Props>()
  })

  it('should keep each member of a union of props', () => {
    const Component: FunctionalComponent<
      { kind: 'a'; a: string } | { kind: 'b'; b: number }
    > = () => null
    const [Plugin] = createVuePlugin('Test', Component)

    expectTypeOf(Plugin)
      .parameter(0)
      .toEqualTypeOf<{ kind: 'a'; a: string } | { kind: 'b'; b: number }>()
  })

  it('should make props with a default value optional', () => {
    const Component = defineComponent({
      props: {
        extra: { type: String, required: true },
        count: { type: Number, default: 0 },
        enabled: Boolean,
      },
      setup: (props) => () => props.extra,
    })
    const [Plugin] = createVuePlugin('Test', Component)

    expectTypeOf(Plugin).parameter(0).toEqualTypeOf<{
      extra: string
      count?: number
      enabled?: boolean
    }>()
  })

  it('should remove the props passed by the devtools', () => {
    const Component = defineComponent<
      TanStackDevtoolsPluginProps & { extra: string }
    >((props) => () => props.extra)
    const [Plugin] = createVuePlugin('Test', Component)

    expectTypeOf(Plugin).parameter(0).toEqualTypeOf<{ extra: string }>()
  })

  it('should require the props passed by the devtools with a value they do not accept', () => {
    const Component = defineComponent<{ theme: number; extra: string }>(
      (props) => () => props.extra,
    )
    const [Plugin] = createVuePlugin('Test', Component)

    expectTypeOf(Plugin).parameter(0).toEqualTypeOf<{
      theme: number
      extra: string
    }>()
  })

  it('should infer the plugin props from the devtools props of a panel', () => {
    const [Panel] = createVuePanel(CoreClass)
    const [Plugin, NoOpPlugin] = createVuePlugin('Test', Panel)

    expectTypeOf(Plugin).parameter(0).toEqualTypeOf<{ extra: string }>()
    expectTypeOf(NoOpPlugin)
      .parameter(0)
      .toEqualTypeOf<Parameters<typeof Plugin>[0]>()
  })

  it('should accept a component typed like a `.vue` file', () => {
    const [Plugin, NoOpPlugin] = createVuePlugin(
      'Test',
      {} as DefineComponent<{}, {}, any>,
    )

    expectTypeOf(Plugin).parameter(0).toEqualTypeOf<{}>()
    expectTypeOf(NoOpPlugin).parameter(0).toEqualTypeOf<{}>()
  })

  it('should type the plugin component as a component', () => {
    const TestComponent = defineComponent({
      props: { extra: { type: String, required: true } },
      setup: (props) => () => props.extra,
    })
    const [Plugin] = createVuePlugin('Test', TestComponent)

    expectTypeOf(Plugin({ extra: '' })).toEqualTypeOf<{
      name: string
      component: Component
      props: { extra: string }
    }>()
  })

  it('should type the no-op plugin the same as the plugin', () => {
    const [Panel] = createVuePanel(CoreClass)
    const [Plugin, NoOpPlugin] = createVuePlugin('Test', Panel)

    expectTypeOf(NoOpPlugin).toEqualTypeOf<typeof Plugin>()
  })

  it('should return plugins that `@tanstack/vue-devtools` accepts', () => {
    const [Panel] = createVuePanel(CoreClass)
    const [Plugin, NoOpPlugin] = createVuePlugin('Test', Panel)
    const dev = Math.random() > 0.5

    expectTypeOf(Plugin({ extra: '' })).toExtend<TanStackDevtoolsVuePlugin>()
    expectTypeOf(
      NoOpPlugin({ extra: '' }),
    ).toExtend<TanStackDevtoolsVuePlugin>()
    expectTypeOf(
      (dev ? Plugin : NoOpPlugin)({ extra: '' }),
    ).toExtend<TanStackDevtoolsVuePlugin>()
  })
})
