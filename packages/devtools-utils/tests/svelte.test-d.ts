import { describe, expectTypeOf, it } from 'vitest'
import { createSveltePanel, createSveltePlugin } from '../src/svelte'
import type { Component } from 'svelte'
import type { DevtoolsPanelProps } from '../src/svelte'

interface CustomProps extends DevtoolsPanelProps {
  extra: string
}

class CoreClass {
  mount(_el: HTMLElement, _props: CustomProps) {}
  unmount() {}
}

interface PluginCustomProps extends Partial<DevtoolsPanelProps> {
  extra: string
}

const PanelComponent: Component<CustomProps> = () => ({})

describe('createSveltePanel', () => {
  it('should type the panel props with the props the core class mounts', () => {
    const [Panel, NoOpPanel] = createSveltePanel<CustomProps, CoreClass>(
      CoreClass,
    )

    expectTypeOf(Panel).toEqualTypeOf<Component<CustomProps, {}, ''>>()
    expectTypeOf(NoOpPanel).toEqualTypeOf<Component<CustomProps, {}, ''>>()
    expectTypeOf(Panel).toExtend<Component<CustomProps>>()
    expectTypeOf(NoOpPanel).toExtend<Component<CustomProps>>()
  })

  it('should accept a core class with an update method or without one', () => {
    class UpdatableCoreClass extends CoreClass {
      update(_props: CustomProps) {
        return true
      }
    }

    expectTypeOf(createSveltePanel<CustomProps, UpdatableCoreClass>)
      .parameter(0)
      .toEqualTypeOf<new () => UpdatableCoreClass>()
    expectTypeOf(createSveltePanel<CustomProps, CoreClass>)
      .parameter(0)
      .toEqualTypeOf<new () => CoreClass>()
  })

  it('should reject a core class whose update does not take the panel props', () => {
    class WrongUpdateCoreClass extends CoreClass {
      update(_props: string) {
        return true
      }
    }

    // @ts-expect-error update must accept the panel props
    createSveltePanel<CustomProps, WrongUpdateCoreClass>(WrongUpdateCoreClass)
  })
})

describe('createSveltePlugin', () => {
  it('should type the plugin with the given component and its props', () => {
    const [Plugin] = createSveltePlugin({
      name: 'Test',
      Component: PanelComponent,
    })

    expectTypeOf(Plugin).parameter(0).toEqualTypeOf<PluginCustomProps>()
    expectTypeOf(Plugin({ extra: 'value' }))
      .toHaveProperty('component')
      .toEqualTypeOf<Component<CustomProps, {}, ''>>()
    expectTypeOf(Plugin({ extra: 'value' }).component).toExtend<
      Component<CustomProps>
    >()
  })

  it('should type the no-op plugin the same as the plugin', () => {
    const [Plugin, NoOpPlugin] = createSveltePlugin({
      name: 'Test',
      Component: PanelComponent,
    })

    expectTypeOf(NoOpPlugin).toEqualTypeOf<typeof Plugin>()
  })

  it('should accept props without the plugin props', () => {
    const [Plugin, NoOpPlugin] = createSveltePlugin({
      name: 'Test',
      Component: PanelComponent,
    })

    Plugin({ extra: 'value' })
    NoOpPlugin({ extra: 'value' })
  })

  it('should accept props that override the plugin props', () => {
    const [Plugin] = createSveltePlugin({
      name: 'Test',
      Component: PanelComponent,
    })

    Plugin({ extra: 'value', theme: 'dark', devtoolsOpen: true })
    // @ts-expect-error - an overridden plugin prop must keep its type
    Plugin({ extra: 'value', theme: 'blue' })
  })

  it('should require the custom props', () => {
    const [Plugin, NoOpPlugin] = createSveltePlugin({
      name: 'Test',
      Component: PanelComponent,
    })

    // @ts-expect-error - 'extra' is required
    Plugin({})
    // @ts-expect-error - 'extra' is required
    Plugin({ theme: 'dark' })
    // @ts-expect-error - 'extra' must be a string
    Plugin({ extra: 1 })
    // @ts-expect-error - 'extra' is required
    NoOpPlugin({})
  })

  it('should require the argument when a prop is required', () => {
    const [Plugin, NoOpPlugin] = createSveltePlugin({
      name: 'Test',
      Component: PanelComponent,
    })

    // @ts-expect-error - 'extra' is required
    Plugin()
    // @ts-expect-error - 'extra' is required
    Plugin(undefined)
    // @ts-expect-error - 'extra' is required
    NoOpPlugin()
    // @ts-expect-error - 'extra' is required
    NoOpPlugin(undefined)
  })

  it('should accept no argument when the custom props are optional', () => {
    const OptionalPanel: Component<
      DevtoolsPanelProps & { extra?: string }
    > = () => ({})
    const [Plugin, NoOpPlugin] = createSveltePlugin({
      name: 'Test',
      Component: OptionalPanel,
    })

    expectTypeOf(Plugin)
      .parameter(0)
      .toEqualTypeOf<Partial<PluginCustomProps> | undefined>()
    Plugin()
    Plugin(undefined)
    Plugin({ extra: 'value' })
    NoOpPlugin()
  })

  it('should accept no argument when the component declares no custom props', () => {
    const PropsPanel: Component<DevtoolsPanelProps> = () => ({})
    const EmptyPanel: Component = () => ({})
    const [PropsPlugin, NoOpPropsPlugin] = createSveltePlugin({
      name: 'Test',
      Component: PropsPanel,
    })
    const [EmptyPlugin, NoOpEmptyPlugin] = createSveltePlugin({
      name: 'Test',
      Component: EmptyPanel,
    })

    PropsPlugin()
    PropsPlugin({ theme: 'dark' })
    NoOpPropsPlugin()
    EmptyPlugin()
    NoOpEmptyPlugin()
  })

  it('should require a plugin prop that does not accept what the devtools pass', () => {
    const DarkPanel: Component<{
      theme?: 'dark'
      devtoolsOpen: boolean
    }> = () => ({})
    const [Plugin] = createSveltePlugin({ name: 'Test', Component: DarkPanel })

    expectTypeOf(Plugin)
      .parameter(0)
      .toEqualTypeOf<{ theme: 'dark' | undefined; devtoolsOpen?: boolean }>()
    // @ts-expect-error - 'theme' is required
    Plugin({})
    // @ts-expect-error - 'theme' is required
    Plugin()
  })

  it('should accept an explicit undefined for a required plugin prop that is optional in the component', () => {
    const NoThemePanel: Component<{ theme?: undefined }> = () => ({})
    const [Plugin, NoOpPlugin] = createSveltePlugin({
      name: 'Test',
      Component: NoThemePanel,
    })

    Plugin({ theme: undefined })
    NoOpPlugin({ theme: undefined })
  })

  it('should keep the known keys of props with an index signature', () => {
    interface IndexedProps extends CustomProps {
      [key: string]: unknown
    }

    const IndexedPanel: Component<IndexedProps> = () => ({})
    const [Plugin] = createSveltePlugin({
      name: 'Test',
      Component: IndexedPanel,
    })

    Plugin({ extra: 'value', other: 1 })
    // @ts-expect-error - 'extra' is required
    Plugin({ other: 1 })
    // @ts-expect-error - an overridden plugin prop must keep its type
    Plugin({ extra: 'value', theme: 'blue' })
  })

  it('should require the plugin props that an index signature does not accept', () => {
    const NumberPanel: Component<Record<string, number>> = () => ({})
    const [Plugin, NoOpPlugin] = createSveltePlugin({
      name: 'Test',
      Component: NumberPanel,
    })

    Plugin({ theme: 1, devtoolsOpen: 1, visible: 1, other: 1 })
    // @ts-expect-error - the plugin props are required
    Plugin()
    // @ts-expect-error - 'devtoolsOpen' and 'visible' are required
    Plugin({ theme: 1 })
    // @ts-expect-error - the plugin props are required
    NoOpPlugin()
  })

  it('should allow a call without props when an index signature accepts the plugin props', () => {
    const UnknownPanel: Component<Record<string, unknown>> = () => ({})
    const [Plugin] = createSveltePlugin({
      name: 'Test',
      Component: UnknownPanel,
    })

    Plugin()
    Plugin({ other: 1 })
  })

  it('should check each plugin prop against the values of an index signature', () => {
    const StringPanel: Component<Record<string, string>> = () => ({})
    const [StringPlugin] = createSveltePlugin({
      name: 'Test',
      Component: StringPanel,
    })
    const MixedPanel: Component<Record<string, string | boolean>> = () => ({})
    const [MixedPlugin] = createSveltePlugin({
      name: 'Test',
      Component: MixedPanel,
    })
    const AnyPanel: Component<Record<string, any>> = () => ({})
    const [AnyPlugin] = createSveltePlugin({
      name: 'Test',
      Component: AnyPanel,
    })

    MixedPlugin({ other: 'value', visible: true })
    AnyPlugin()
    AnyPlugin({ other: 1 })
    // @ts-expect-error - 'devtoolsOpen' and 'visible' are not strings
    StringPlugin()
    // @ts-expect-error - the devtools can pass 'undefined' for 'visible'
    MixedPlugin({ other: 'value' })
  })

  it('should allow a call without props when the component takes none', () => {
    const EmptyPanel: Component<Record<string, never>> = () => ({})
    const [Plugin, NoOpPlugin] = createSveltePlugin({
      name: 'Test',
      Component: EmptyPanel,
    })

    Plugin()
    NoOpPlugin()
    // @ts-expect-error - the component takes no props
    Plugin({ theme: 'dark' })
    // @ts-expect-error - the component takes no props
    NoOpPlugin({ other: 1 })
  })

  it('should keep each member of a union of props', () => {
    const UnionPanel: Component<
      DevtoolsPanelProps &
        ({ kind: 'text'; text: string } | { kind: 'count'; count: number })
    > = () => ({})
    const [Plugin] = createSveltePlugin({ name: 'Test', Component: UnionPanel })

    Plugin({ kind: 'text', text: 'value' })
    Plugin({ kind: 'count', count: 1 })
    // @ts-expect-error - 'count' is required for this 'kind'
    Plugin({ kind: 'count', text: 'value' })
    // @ts-expect-error - every member of the union has a required prop
    Plugin()
  })

  it('should reject an undefined plugin prop unless the component accepts it', () => {
    const OptionalPanel: Component<Partial<DevtoolsPanelProps>> = () => ({})
    const [Plugin, NoOpPlugin] = createSveltePlugin({
      name: 'Test',
      Component: PanelComponent,
    })
    const [OptionalPlugin] = createSveltePlugin({
      name: 'Test',
      Component: OptionalPanel,
    })
    const theme = undefined as 'light' | 'dark' | undefined
    const visibleProps: { visible?: boolean } = {}
    const optionalProps: { theme?: 'light' | 'dark'; visible?: boolean } = {}

    Plugin({ extra: 'value', visible: undefined })
    OptionalPlugin({ theme, devtoolsOpen: undefined })
    Plugin({ extra: 'value', ...visibleProps })
    OptionalPlugin(optionalProps)
    // @ts-expect-error - 'theme' can be undefined
    Plugin({ extra: 'value', ...optionalProps })
    // @ts-expect-error - 'theme' must not be undefined
    Plugin({ extra: 'value', theme: undefined })
    // @ts-expect-error - 'theme' can be undefined
    Plugin({ extra: 'value', theme })
    // @ts-expect-error - 'devtoolsOpen' must not be undefined
    NoOpPlugin({ extra: 'value', devtoolsOpen: undefined })
  })

  it('should accept props of type any, unless a plugin prop is set to undefined', () => {
    const PropsPanel: Component<DevtoolsPanelProps> = () => ({})
    const [Plugin, NoOpPlugin] = createSveltePlugin({
      name: 'Test',
      Component: PropsPanel,
    })
    const anyProps: Record<string, any> = {}

    Plugin(anyProps)
    NoOpPlugin(anyProps)
    // @ts-expect-error - 'theme' must not be undefined
    Plugin({ theme: undefined })
    // @ts-expect-error - 'theme' must not be undefined
    Plugin({ ...anyProps, theme: undefined })
  })

  it('should check an undefined plugin prop against each member of a union of props', () => {
    const UnionPanel: Component<
      | { kind: 'optional'; theme?: 'light' | 'dark' }
      | { kind: 'required'; theme: 'light' | 'dark' }
      | { kind: 'none' }
    > = () => ({})
    const [Plugin] = createSveltePlugin({ name: 'Test', Component: UnionPanel })

    Plugin({ kind: 'optional', theme: undefined })
    Plugin({ kind: 'required' })
    Plugin({ kind: 'required', theme: 'dark' })
    Plugin({ kind: 'none' })
    // @ts-expect-error - 'theme' must not be undefined for this 'kind'
    Plugin({ kind: 'required', theme: undefined })
    // @ts-expect-error - one of the members is required
    Plugin({ theme: 'dark' })
  })

  it('should check an undefined plugin prop in each member of a union of passed props', () => {
    const [Plugin] = createSveltePlugin({
      name: 'Test',
      Component: PanelComponent,
    })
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

  it('should reject unknown props and infer the types of callbacks', () => {
    const CallbackPanel: Component<
      DevtoolsPanelProps & { onSelect: (id: number) => void }
    > = () => ({})
    const [Plugin] = createSveltePlugin({
      name: 'Test',
      Component: CallbackPanel,
    })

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
    const AnyPanel: Component<any> = () => ({})
    const [Plugin] = createSveltePlugin({ name: 'Test', Component: AnyPanel })

    Plugin()
    Plugin({ label: 'x' })
  })

  it('should return a plugin that the devtools accept', () => {
    // The parts of 'TanStackDevtoolsSveltePlugin' that depend on the props
    interface AcceptedPlugin {
      name: string | Component<any>
      component: Component<any>
      props?: Record<string, any>
    }

    const [Plugin, NoOpPlugin] = createSveltePlugin({
      name: 'Test',
      Component: PanelComponent,
    })

    expectTypeOf(Plugin({ extra: 'value' })).toExtend<AcceptedPlugin>()
    expectTypeOf(NoOpPlugin({ extra: 'value' })).toExtend<AcceptedPlugin>()
  })
})
