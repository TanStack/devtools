import { describe, expectTypeOf, it } from 'vitest'
import { defineComponent } from 'vue'
import { constructCoreClass } from '../src/solid/class'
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
  defaultOpen?: boolean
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

  it('should accept a core class whose `mount` requires the props', () => {
    class CoreClassWithRequiredProps {
      constructor(_props: CustomProps) {}
      mount(_el: HTMLElement, _props: TanStackDevtoolsPluginProps) {}
      unmount() {}
    }

    const [Panel, NoOpPanel] = createVuePanel(CoreClassWithRequiredProps)

    expectTypeOf(Panel).toEqualTypeOf<
      DefineComponent<{
        devtoolsProps: CustomProps
      }>
    >()
    expectTypeOf(NoOpPanel).toEqualTypeOf<typeof Panel>()
  })

  it('should accept the core classes of `constructCoreClass`', () => {
    const [DevtoolsCore, NoOpDevtoolsCore] = constructCoreClass(() =>
      Promise.resolve({ default: () => null }),
    )
    const [Panel, NoOpPanel] = createVuePanel(DevtoolsCore)

    expectTypeOf(Panel).toEqualTypeOf<
      DefineComponent<{
        devtoolsProps: DevtoolsPanelProps
      }>
    >()
    expectTypeOf(NoOpPanel).toEqualTypeOf<typeof Panel>()

    const [PanelOfNoOpCore] = createVuePanel(NoOpDevtoolsCore)

    expectTypeOf(PanelOfNoOpCore).toEqualTypeOf<typeof Panel>()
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

  it('should require the plugin props that an index signature does not accept', () => {
    const Component: FunctionalComponent<Record<string, number>> = () => null
    const [Plugin, NoOpPlugin] = createVuePlugin('Test', Component)

    Plugin({ theme: 1, devtoolsOpen: 1, visible: 1, other: 1 })
    // @ts-expect-error - the plugin props are required
    Plugin()
    // @ts-expect-error - 'devtoolsOpen' and 'visible' are required
    Plugin({ theme: 1 })
    // @ts-expect-error - the plugin props are required
    NoOpPlugin()
  })

  it('should allow a call without props when an index signature accepts the plugin props', () => {
    const Component: FunctionalComponent<Record<string, unknown>> = () => null
    const [Plugin] = createVuePlugin('Test', Component)

    Plugin()
    Plugin({ other: 1 })
  })

  it('should check each plugin prop against the values of an index signature', () => {
    const StringComponent: FunctionalComponent<Record<string, string>> = () =>
      null
    const [StringPlugin] = createVuePlugin('Test', StringComponent)
    const MixedComponent: FunctionalComponent<
      Record<string, string | boolean>
    > = () => null
    const [MixedPlugin] = createVuePlugin('Test', MixedComponent)
    const AnyComponent: FunctionalComponent<Record<string, any>> = () => null
    const [AnyPlugin] = createVuePlugin('Test', AnyComponent)

    MixedPlugin({ other: 'value', visible: true })
    AnyPlugin()
    AnyPlugin({ other: 1 })
    // @ts-expect-error - 'devtoolsOpen' and 'visible' are not strings
    StringPlugin()
    // @ts-expect-error - the devtools can pass 'undefined' for 'visible'
    MixedPlugin({ other: 'value' })
  })

  it('should allow a call without props when the component takes none', () => {
    const Component: FunctionalComponent<Record<string, never>> = () => null
    const [Plugin, NoOpPlugin] = createVuePlugin('Test', Component)

    Plugin()
    NoOpPlugin()
    // @ts-expect-error - the component takes no props
    Plugin({ theme: 'dark' })
    // @ts-expect-error - the component takes no props
    NoOpPlugin({ other: 1 })
  })

  it('should reject an undefined plugin prop unless the component accepts it', () => {
    const TestComponent = defineComponent<CustomProps>(
      (props) => () => props.extra,
    )
    const OptionalComponent = defineComponent<Partial<DevtoolsPanelProps>>(
      (props) => () => props.theme,
    )
    const [Plugin, NoOpPlugin] = createVuePlugin('Test', TestComponent)
    const [OptionalPlugin] = createVuePlugin('Test', OptionalComponent)
    const theme = undefined as 'light' | 'dark' | undefined
    const visibleProps: { visible?: boolean } = {}
    const optionalProps: { theme?: 'light' | 'dark'; visible?: boolean } = {}

    Plugin({ extra: 'value', visible: undefined })
    OptionalPlugin({ theme, devtoolsOpen: undefined })
    Plugin({ extra: 'value', ...visibleProps })
    OptionalPlugin(optionalProps)
    OptionalPlugin(undefined)
    // @ts-expect-error - 'theme' can be undefined
    Plugin({ extra: 'value', ...optionalProps })
    // @ts-expect-error - 'theme' must not be undefined
    Plugin({ extra: 'value', theme: undefined })
    // @ts-expect-error - 'theme' can be undefined
    Plugin({ extra: 'value', theme })
    // @ts-expect-error - 'devtoolsOpen' must not be undefined
    NoOpPlugin({ extra: 'value', devtoolsOpen: undefined })
    // @ts-expect-error - 'extra' is required
    Plugin(undefined)
  })

  it('should check an undefined plugin prop from the props options of the component', () => {
    const props = {
      theme: { type: String as PropType<'light' | 'dark'>, required: true },
      devtoolsOpen: Boolean,
    } as const
    const [Plugin] = createVuePlugin(
      'Test',
      defineComponent({ props, setup: (_props) => () => null }),
    )
    const [OptionsPlugin] = createVuePlugin('Test', {
      props,
      render: () => null,
    })

    Plugin({ devtoolsOpen: undefined })
    OptionsPlugin({ devtoolsOpen: undefined })
    // @ts-expect-error - 'theme' must not be undefined
    Plugin({ theme: undefined })
    // @ts-expect-error - 'theme' must not be undefined
    OptionsPlugin({ theme: undefined })
  })

  it('should check an undefined plugin prop in the devtools props of a component', () => {
    const [Panel] = createVuePanel(CoreClass)
    const [Plugin] = createVuePlugin('Test', Panel)
    const Component: FunctionalComponent<{
      theme?: 'light' | 'dark'
      devtoolsProps: DevtoolsPanelProps
    }> = () => null
    const [BothPlugin] = createVuePlugin('Test', Component)

    Plugin({ extra: 'value', visible: undefined })
    BothPlugin({ theme: 'dark' })
    // @ts-expect-error - 'theme' must not be undefined
    Plugin({ extra: 'value', theme: undefined })
    // @ts-expect-error - 'theme' must not be undefined in 'devtoolsProps'
    BothPlugin({ theme: undefined })
  })

  it('should check an undefined plugin prop with an explicit props type argument', () => {
    const component = {} as DefineComponent<CustomProps, {}, unknown>
    const [Plugin] = createVuePlugin<CustomProps>('Test', component)

    Plugin({ extra: 'value', visible: undefined })
    // @ts-expect-error - 'theme' must not be undefined
    Plugin({ extra: 'value', theme: undefined })
  })

  it('should accept props of type any, unless a plugin prop is set to undefined', () => {
    const Component: FunctionalComponent<DevtoolsPanelProps> = () => null
    const [Plugin, NoOpPlugin] = createVuePlugin('Test', Component)
    const anyProps: Record<string, any> = {}

    Plugin(anyProps)
    NoOpPlugin(anyProps)
    // @ts-expect-error - 'theme' must not be undefined
    Plugin({ theme: undefined })
    // @ts-expect-error - 'theme' must not be undefined
    Plugin({ ...anyProps, theme: undefined })
  })

  it('should check an undefined plugin prop against each member of a union of props', () => {
    const Component: FunctionalComponent<
      | { kind: 'optional'; theme?: 'light' | 'dark' }
      | { kind: 'required'; theme: 'light' | 'dark' }
      | { kind: 'none' }
    > = () => null
    const [Plugin] = createVuePlugin('Test', Component)

    Plugin({ kind: 'optional', theme: undefined })
    Plugin({ kind: 'required' })
    Plugin({ kind: 'required', theme: 'dark' })
    Plugin({ kind: 'none' })
    // @ts-expect-error - 'theme' must not be undefined for this 'kind'
    Plugin({ kind: 'required', theme: undefined })
    // @ts-expect-error - one of the members is required
    Plugin({ theme: 'dark' })
    // @ts-expect-error - every member of the union has a required prop
    Plugin()
  })

  it('should check an undefined plugin prop in each member of a union of passed props', () => {
    const TestComponent = defineComponent<CustomProps>(
      (props) => () => props.extra,
    )
    const [Plugin] = createVuePlugin('Test', TestComponent)
    const condition = true as boolean
    const validProps = { extra: 'value' } as
      | { extra: string; theme: 'dark' }
      | { extra: string }
    const invalidProps = { extra: 'value' } as
      | { extra: string; theme: undefined }
      | { extra: string }

    Plugin(validProps)
    Plugin(condition ? { extra: 'value', theme: 'dark' } : { extra: 'value' })
    // @ts-expect-error - 'theme' can be undefined
    Plugin(invalidProps)
  })

  it('should accept an explicit undefined for a required plugin prop that is optional in the component', () => {
    const Component: FunctionalComponent<{ theme?: undefined }> = () => null
    const [Plugin, NoOpPlugin] = createVuePlugin('Test', Component)

    Plugin({ theme: undefined })
    NoOpPlugin({ theme: undefined })
  })

  it('should reject unknown props and infer the types of callbacks', () => {
    const Component = defineComponent({
      props: {
        theme: { type: String as PropType<'light' | 'dark'>, required: true },
      },
      emits: { select: (_id: number) => true },
      setup: (props) => () => props.theme,
    })
    const [Plugin] = createVuePlugin('Test', Component)

    Plugin({
      theme: 'dark',
      onSelect: (id) => expectTypeOf(id).toEqualTypeOf<number>(),
    })
    // @ts-expect-error - the component has no such prop
    Plugin({ onSelect: () => {}, unknown: 1 })
    // @ts-expect-error - the component has no such prop
    Plugin({ onSelect: () => {}, theme: 'dark', unknown: 1 })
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

describe('createVuePlugin with an options object', () => {
  const TestComponent = defineComponent<CustomProps>(
    (props) => () => props.extra,
  )

  it('should infer the same plugin props as the separate arguments', () => {
    const PropsOptions = defineComponent({
      props: {
        extra: { type: String, required: true },
        count: { type: Number, default: 0 },
      },
      emits: { select: (_id: number) => true },
      setup: (props) => () => props.extra,
    })
    const ComponentOptions = {
      props: { extra: { type: String, required: true as const } },
      emits: { change: (_value: string) => true },
      render: () => null,
    }
    const UnionProps: FunctionalComponent<
      { kind: 'a'; a: string } | { kind: 'b'; b: number }
    > = () => null
    const NarrowTheme: FunctionalComponent<{ theme: 'dark' }> = () => null
    const VueFile = {} as DefineComponent<{}, {}, any>
    const [Panel] = createVuePanel(CoreClass)

    const [A] = createVuePlugin({ name: 'Test', Component: PropsOptions })
    const [PositionalA] = createVuePlugin('Test', PropsOptions)
    expectTypeOf<Parameters<typeof A>>().toEqualTypeOf<
      Parameters<typeof PositionalA>
    >()
    const [B] = createVuePlugin({ name: 'Test', Component: ComponentOptions })
    const [PositionalB] = createVuePlugin('Test', ComponentOptions)
    expectTypeOf<Parameters<typeof B>>().toEqualTypeOf<
      Parameters<typeof PositionalB>
    >()
    const [C] = createVuePlugin({ name: 'Test', Component: UnionProps })
    const [PositionalC] = createVuePlugin('Test', UnionProps)
    expectTypeOf<Parameters<typeof C>>().toEqualTypeOf<
      Parameters<typeof PositionalC>
    >()
    const [D] = createVuePlugin({ name: 'Test', Component: NarrowTheme })
    const [PositionalD] = createVuePlugin('Test', NarrowTheme)
    expectTypeOf<Parameters<typeof D>>().toEqualTypeOf<
      Parameters<typeof PositionalD>
    >()
    const [E] = createVuePlugin({ name: 'Test', Component: VueFile })
    const [PositionalE] = createVuePlugin('Test', VueFile)
    expectTypeOf<Parameters<typeof E>>().toEqualTypeOf<
      Parameters<typeof PositionalE>
    >()
    const [F] = createVuePlugin({ name: 'Test', Component: Panel })
    expectTypeOf(F).parameter(0).toEqualTypeOf<PluginCustomProps>()
  })

  it('should check the custom props', () => {
    const [Plugin, NoOpPlugin] = createVuePlugin({
      name: 'Test',
      Component: TestComponent,
    })

    expectTypeOf(Plugin).parameter(0).toEqualTypeOf<PluginCustomProps>()
    Plugin({ extra: 'value' })
    Plugin({ extra: 'value', theme: 'dark', visible: undefined })
    // @ts-expect-error - 'extra' is required
    Plugin()
    // @ts-expect-error - 'extra' is required
    NoOpPlugin()
    // @ts-expect-error - 'extra' is required
    Plugin({ theme: 'dark' })
    // @ts-expect-error - 'extra' must be a string
    Plugin({ extra: 1 })
    // @ts-expect-error - the component has no such prop
    Plugin({ extra: 'value', unknown: 1 })
    // @ts-expect-error - an overridden plugin prop must keep its type
    Plugin({ extra: 'value', theme: 'blue' })
    // @ts-expect-error - 'theme' must not be undefined
    Plugin({ extra: 'value', theme: undefined })
    // @ts-expect-error - 'devtoolsOpen' must not be undefined
    NoOpPlugin({ extra: 'value', devtoolsOpen: undefined })
  })

  it('should accept no argument when no prop is required', () => {
    const [Plugin, NoOpPlugin] = createVuePlugin({
      name: 'Test',
      Component: defineComponent<DevtoolsPanelProps>(
        (props) => () => props.theme,
      ),
    })

    Plugin()
    NoOpPlugin()
  })

  it('should apply the same rules to an explicit props type argument', () => {
    const [Plugin, NoOpPlugin] = createVuePlugin<CustomProps>({
      name: 'Test',
      id: 'test',
      Component: {} as DefineComponent<CustomProps, {}, unknown>,
    })

    expectTypeOf(Plugin).parameter(0).toEqualTypeOf<PluginCustomProps>()
    expectTypeOf(NoOpPlugin).toEqualTypeOf<typeof Plugin>()
    // @ts-expect-error - 'extra' is required
    Plugin()
    // @ts-expect-error - 'theme' must not be undefined
    Plugin({ extra: 'value', theme: undefined })
  })

  it('should check the options', () => {
    // @ts-expect-error - 'Component' is required
    createVuePlugin({ name: 'Test' })
    // @ts-expect-error - 'name' is required
    createVuePlugin({ Component: TestComponent })
    // @ts-expect-error - the key is 'Component'
    createVuePlugin({ name: 'Test', component: TestComponent })
    // @ts-expect-error - there is no such option
    createVuePlugin({ name: 'Test', Component: TestComponent, open: true })
    createVuePlugin({
      name: 'Test',
      Component: TestComponent,
      // @ts-expect-error - 'defaultOpen' must be a boolean
      defaultOpen: 'true',
    })
    // @ts-expect-error - the separate arguments take no options
    createVuePlugin('Test', TestComponent, { id: 'test' })
  })

  it('should return the details in both plugins', () => {
    const [Plugin, NoOpPlugin] = createVuePlugin({
      name: 'Test',
      id: 'test',
      defaultOpen: true,
      Component: TestComponent,
    })

    expectTypeOf(Plugin({ extra: '' })).toEqualTypeOf<{
      name: string
      id?: string
      defaultOpen?: boolean
      component: Component
      props: PluginCustomProps
    }>()
    expectTypeOf(NoOpPlugin).toEqualTypeOf<typeof Plugin>()
    expectTypeOf(Plugin({ extra: '' })).toExtend<TanStackDevtoolsVuePlugin>()
  })
})
