import { describe, expectTypeOf, it } from 'vitest'
import { defineComponent } from 'vue'
import { createVuePanel, createVuePlugin } from '../src/vue'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'
import type {
  Component,
  DefineComponent,
  FunctionalComponent,
  PropType,
} from 'vue'
import type { DevtoolsPanelProps } from '../src/vue'

interface CustomProps extends DevtoolsPanelProps {
  extra: string
}

interface PluginCustomProps extends Partial<DevtoolsPanelProps> {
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

  it('should apply the same rules to an explicit props type argument', () => {
    const component = {} as DefineComponent<CustomProps, {}, unknown>
    const [Plugin, NoOpPlugin] = createVuePlugin<CustomProps>('Test', component)

    expectTypeOf(Plugin).parameter(0).toEqualTypeOf<PluginCustomProps>()
    expectTypeOf(NoOpPlugin).toEqualTypeOf<typeof Plugin>()
    // @ts-expect-error - 'extra' is required
    Plugin()
  })

  it('should keep `devtoolsProps` of an explicit props type argument', () => {
    type Props = { devtoolsProps: CustomProps }
    const [Panel] = createVuePanel(CoreClass)
    const [Plugin] = createVuePlugin<Props>(
      'Test',
      Panel as DefineComponent<Props, {}, unknown>,
    )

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

  it('should make the props passed by the devtools optional', () => {
    const Component = defineComponent<
      TanStackDevtoolsPluginProps & { extra: string }
    >((props) => () => props.extra)
    const [Plugin, NoOpPlugin] = createVuePlugin('Test', Component)

    expectTypeOf(Plugin).parameter(0).toEqualTypeOf<PluginCustomProps>()
    Plugin({ extra: 'value' })
    Plugin({ extra: 'value', theme: 'dark', devtoolsOpen: true, visible: true })
    NoOpPlugin({ extra: 'value', theme: 'dark' })
    // @ts-expect-error - an overridden plugin prop must keep its type
    Plugin({ extra: 'value', theme: 'blue' })
  })

  it('should only accept the plugin props that the component declares', () => {
    const Component = defineComponent<{ theme: 'light' | 'dark' }>(
      (props) => () => props.theme,
    )
    const [Plugin] = createVuePlugin('Test', Component)

    Plugin({ theme: 'dark' })
    // @ts-expect-error - 'devtoolsOpen' is not a prop of the component
    Plugin({ devtoolsOpen: true })
  })

  it('should make the plugin props from the props options optional', () => {
    const Component = defineComponent({
      props: {
        theme: {
          type: String as PropType<'light' | 'dark'>,
          required: true,
        },
        devtoolsOpen: Boolean,
      },
      setup: (props) => () => props.theme,
    })
    const [Plugin] = createVuePlugin('Test', Component)

    expectTypeOf(Plugin)
      .parameter(0)
      .toEqualTypeOf<
        { theme?: 'light' | 'dark'; devtoolsOpen?: boolean } | undefined
      >()
  })

  it('should require the custom props', () => {
    const Component = defineComponent<CustomProps>((props) => () => props.extra)
    const [Plugin, NoOpPlugin] = createVuePlugin('Test', Component)

    // @ts-expect-error - 'extra' is required
    Plugin()
    // @ts-expect-error - 'extra' is required
    Plugin({})
    // @ts-expect-error - 'extra' is required
    Plugin({ theme: 'dark' })
    // @ts-expect-error - 'extra' must be a string
    Plugin({ extra: 1 })
    // @ts-expect-error - 'extra' is required
    NoOpPlugin()
  })

  it('should accept no argument when no prop is required', () => {
    interface OptionalProps extends DevtoolsPanelProps {
      count?: number
    }

    const Component = defineComponent<OptionalProps>(
      (props) => () => props.count,
    )
    const [Plugin, NoOpPlugin] = createVuePlugin('Test', Component)

    Plugin()
    Plugin({})
    Plugin({ count: 1 })
    NoOpPlugin()
    NoOpPlugin({})
    expectTypeOf(Plugin()).toExtend<TanStackDevtoolsVuePlugin>()
    expectTypeOf(Plugin().props).toEqualTypeOf<Partial<OptionalProps>>()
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

  it('should require a plugin prop that does not accept what the devtools pass', () => {
    const Component: FunctionalComponent<{
      theme?: 'dark'
      devtoolsOpen: boolean
    }> = () => null
    const [Plugin] = createVuePlugin('Test', Component)

    expectTypeOf(Plugin)
      .parameter(0)
      .toEqualTypeOf<{ theme: 'dark' | undefined; devtoolsOpen?: boolean }>()
    // @ts-expect-error - 'theme' is required
    Plugin()
    // @ts-expect-error - 'theme' is required
    Plugin({})
  })

  it('should keep the known keys of props with an index signature', () => {
    interface IndexedProps extends CustomProps {
      [key: string]: unknown
    }

    const Component: FunctionalComponent<IndexedProps> = () => null
    const [Plugin] = createVuePlugin('Test', Component)

    Plugin({ extra: 'value', other: 1 })
    // @ts-expect-error - 'extra' is required
    Plugin({ other: 1 })
    // @ts-expect-error - an overridden plugin prop must keep its type
    Plugin({ extra: 'value', theme: 'blue' })
  })

  it('should accept any props when the component does', () => {
    const Component: FunctionalComponent<any> = () => null
    const [Plugin] = createVuePlugin('Test', Component)

    Plugin()
    Plugin({ label: 'x' })
  })

  it('should infer the plugin props from the devtools props of a panel', () => {
    const [Panel] = createVuePanel(CoreClass)
    const [Plugin, NoOpPlugin] = createVuePlugin('Test', Panel)

    expectTypeOf(Plugin).parameter(0).toEqualTypeOf<PluginCustomProps>()
    expectTypeOf(NoOpPlugin)
      .parameter(0)
      .toEqualTypeOf<Parameters<typeof Plugin>[0]>()
  })

  it('should accept a component typed like a `.vue` file', () => {
    const [Plugin, NoOpPlugin] = createVuePlugin(
      'Test',
      {} as DefineComponent<{}, {}, any>,
    )

    expectTypeOf(Plugin).parameter(0).toEqualTypeOf<{} | undefined>()
    expectTypeOf(NoOpPlugin).parameter(0).toEqualTypeOf<{} | undefined>()
    Plugin()
    Plugin({})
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
