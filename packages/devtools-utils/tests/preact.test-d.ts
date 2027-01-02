import { h } from 'preact'
import { describe, expectTypeOf, it } from 'vitest'
import { createPreactPanel, createPreactPlugin } from '../src/preact'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'
import type { JSX } from 'preact'
import type { DevtoolsPanelProps } from '../src/preact'

class CoreClass {
  mount(_el: HTMLElement, _props: TanStackDevtoolsPluginProps) {}
  unmount() {}
}

interface CustomProps extends DevtoolsPanelProps {
  extra: string
}

interface PluginCustomProps extends Partial<DevtoolsPanelProps> {
  extra: string
}

const PanelComponent = (_props: CustomProps): JSX.Element => h('div', null)

describe('createPreactPanel', () => {
  it('should type the panel props with the given component props', () => {
    const [Panel, NoOpPanel] = createPreactPanel<CustomProps, CoreClass>(
      CoreClass,
    )

    expectTypeOf(Panel).parameter(0).toEqualTypeOf<CustomProps>()
    expectTypeOf(NoOpPanel).toEqualTypeOf<typeof Panel>()
  })

  it('should fall back to the plugin props when no component props are given', () => {
    const [Panel] = createPreactPanel(CoreClass)

    expectTypeOf(Panel)
      .parameter(0)
      .toEqualTypeOf<TanStackDevtoolsPluginProps>()
  })

  it('should accept a core class with update', () => {
    createPreactPanel(
      class {
        mount(_el: HTMLElement, _props: TanStackDevtoolsPluginProps) {}
        unmount() {}
        update(_props: TanStackDevtoolsPluginProps) {
          return true
        }
      },
    )
  })

  it('should accept a core class without update', () => {
    const [Panel] = createPreactPanel(
      class {
        mount(_el: HTMLElement, _props: TanStackDevtoolsPluginProps) {}
        unmount() {}
      },
    )

    expectTypeOf(Panel)
      .parameter(0)
      .toEqualTypeOf<TanStackDevtoolsPluginProps>()
  })

  it('should reject a core class whose update does not take the plugin props', () => {
    createPreactPanel(
      // @ts-expect-error update must accept the plugin props
      class {
        mount(_el: HTMLElement, _props: TanStackDevtoolsPluginProps) {}
        unmount() {}
        update(_props: number) {
          return true
        }
      },
    )
  })

  it('should reject a core class without mount and unmount', () => {
    // @ts-expect-error the core class must implement mount and unmount
    createPreactPanel(class {})
  })
})

describe('createPreactPlugin', () => {
  it('should render the component with the plugin props', () => {
    const [Plugin, NoOpPlugin] = createPreactPlugin({
      name: 'Test',
      Component: () => h('div', null),
    })

    expectTypeOf(Plugin().render).toEqualTypeOf<
      (el: HTMLElement, props: TanStackDevtoolsPluginProps) => JSX.Element
    >()
    expectTypeOf(NoOpPlugin).toEqualTypeOf<typeof Plugin>()
  })

  it('should require a component', () => {
    // @ts-expect-error the component is required
    createPreactPlugin({ name: 'Test' })
  })

  it('should accept a component that returns any value Preact can render', () => {
    const condition = true as boolean
    const [Plugin] = createPreactPlugin({
      name: 'Test',
      Component: ({ extra }: CustomProps) =>
        condition ? h('div', null, extra) : null,
    })

    Plugin({ extra: 'value' })
    // @ts-expect-error - 'extra' is required
    Plugin()
    createPreactPlugin({ name: 'Test', Component: () => null })
    createPreactPlugin({ name: 'Test', Component: () => undefined })
    createPreactPlugin({ name: 'Test', Component: () => false })
    createPreactPlugin({ name: 'Test', Component: () => 'text' })
    createPreactPlugin({ name: 'Test', Component: () => 1 })
    createPreactPlugin({ name: 'Test', Component: () => ['text', null] })
    createPreactPlugin({
      name: 'Test',
      Component: (): ReadonlyArray<string> => ['text'],
    })
  })

  it('should reject a component that returns a value Preact cannot render', () => {
    // @ts-expect-error - an object cannot be rendered
    createPreactPlugin({ name: 'Test', Component: () => ({ a: 1 }) })
    // @ts-expect-error - a promise is not supported, so neither is an async component
    createPreactPlugin({ name: 'Test', Component: () => Promise.resolve(null) })
  })

  it('should infer the custom props from the component', () => {
    const [Plugin, NoOpPlugin] = createPreactPlugin({
      name: 'Test',
      Component: PanelComponent,
    })

    expectTypeOf<Parameters<typeof Plugin>[0]>().toExtend<PluginCustomProps>()
    expectTypeOf<PluginCustomProps>().toExtend<Parameters<typeof Plugin>[0]>()
    expectTypeOf(NoOpPlugin).toEqualTypeOf<typeof Plugin>()
  })

  it('should accept props that override the plugin props', () => {
    const [Plugin, NoOpPlugin] = createPreactPlugin({
      name: 'Test',
      Component: PanelComponent,
    })

    Plugin({ extra: 'value' })
    Plugin({ extra: 'value', theme: 'dark', devtoolsOpen: true, visible: true })
    NoOpPlugin({ extra: 'value', theme: 'dark' })
    // @ts-expect-error - an overridden plugin prop must keep its type
    Plugin({ extra: 'value', theme: 'blue' })
  })

  it('should require the custom props', () => {
    const [Plugin, NoOpPlugin] = createPreactPlugin({
      name: 'Test',
      Component: PanelComponent,
    })

    // @ts-expect-error - 'extra' is required
    Plugin()
    // @ts-expect-error - 'extra' is required
    Plugin({ theme: 'dark' })
    // @ts-expect-error - 'extra' must be a string
    Plugin({ extra: 1 })
    // @ts-expect-error - 'extra' is required
    NoOpPlugin()
  })

  it('should allow a call without props when none is required', () => {
    const [Plugin, NoOpPlugin] = createPreactPlugin({
      name: 'Test',
      Component: (_props: DevtoolsPanelProps & { label?: string }) =>
        h('div', null),
    })

    Plugin()
    Plugin({})
    Plugin({ label: 'value' })
    NoOpPlugin()
    // @ts-expect-error - 'label' must be a string
    Plugin({ label: 1 })
  })

  it('should accept an inline component without types and a component without props', () => {
    const [InlinePlugin] = createPreactPlugin({
      name: 'Test',
      Component: (props) => {
        expectTypeOf(props).toEqualTypeOf<DevtoolsPanelProps>()
        return h('div', null)
      },
    })
    const [EmptyPlugin] = createPreactPlugin({
      name: 'Test',
      Component: () => h('div', null),
    })

    InlinePlugin()
    InlinePlugin({ theme: 'dark' })
    EmptyPlugin()
    // @ts-expect-error - the component has no such prop
    InlinePlugin({ extra: 'value' })
  })

  it('should accept a component whose props can be undefined', () => {
    const [Plugin] = createPreactPlugin({
      name: 'Test',
      Component: (_props?: DevtoolsPanelProps) => h('div', null),
    })
    const [CustomPlugin] = createPreactPlugin({
      name: 'Test',
      Component: (_props?: CustomProps) => h('div', null),
    })

    Plugin()
    CustomPlugin({ extra: 'value' })
    // @ts-expect-error - 'extra' is required
    CustomPlugin()
  })

  it('should accept the panels of createPreactPanel', () => {
    const [Panel] = createPreactPanel(CoreClass)
    const [CustomPanel] = createPreactPanel<CustomProps, CoreClass>(CoreClass)
    const [Plugin] = createPreactPlugin({ name: 'Test', Component: Panel })
    const [CustomPlugin] = createPreactPlugin({
      name: 'Test',
      Component: CustomPanel,
    })

    Plugin()
    CustomPlugin({ extra: 'value' })
    // @ts-expect-error - 'extra' is required
    CustomPlugin()
  })

  it('should require a plugin prop that does not accept what the devtools pass', () => {
    const [Plugin] = createPreactPlugin({
      name: 'Test',
      Component: (_props: { theme?: 'dark'; devtoolsOpen: boolean }) =>
        h('div', null),
    })

    Plugin({ theme: 'dark' })
    Plugin({ theme: undefined, devtoolsOpen: true })
    // @ts-expect-error - 'theme' must be one the component accepts
    Plugin({ theme: 'light' })
    // @ts-expect-error - 'theme' is required
    Plugin()
    // @ts-expect-error - 'theme' is required
    Plugin({})
  })

  it('should accept an explicit undefined for a required plugin prop that is optional in the component', () => {
    const [Plugin] = createPreactPlugin({
      name: 'Test',
      Component: (_props: { theme?: undefined }) => h('div', null),
    })

    Plugin({ theme: undefined })
    // @ts-expect-error - 'theme' is required
    Plugin()
  })

  it('should keep the known keys of props with an index signature', () => {
    interface IndexedProps extends CustomProps {
      [key: string]: unknown
    }

    const [Plugin] = createPreactPlugin({
      name: 'Test',
      Component: (_props: IndexedProps) => h('div', null),
    })

    Plugin({ extra: 'value', other: 1 })
    // @ts-expect-error - 'extra' is required
    Plugin({ other: 1 })
    // @ts-expect-error - an overridden plugin prop must keep its type
    Plugin({ extra: 'value', theme: 'blue' })
  })

  it('should reject an undefined plugin prop unless the component accepts it', () => {
    const [Plugin, NoOpPlugin] = createPreactPlugin({
      name: 'Test',
      Component: PanelComponent,
    })
    const [OptionalPlugin] = createPreactPlugin({
      name: 'Test',
      Component: (_props: Partial<DevtoolsPanelProps>) => h('div', null),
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
    const [Plugin, NoOpPlugin] = createPreactPlugin({
      name: 'Test',
      Component: (_props: DevtoolsPanelProps) => h('div', null),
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
    type UnionProps =
      | { kind: 'optional'; theme?: 'light' | 'dark' }
      | { kind: 'required'; theme: 'light' | 'dark' }
      | { kind: 'none' }

    const [Plugin] = createPreactPlugin({
      name: 'Test',
      Component: (_props: UnionProps) => h('div', null),
    })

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
    const [Plugin] = createPreactPlugin({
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

  it('should reject a key, since Preact does not pass it to the component', () => {
    const [Plugin] = createPreactPlugin({
      name: 'Test',
      Component: (_props: { key: string }) => h('div', null),
    })
    const [OptionalPlugin] = createPreactPlugin({
      name: 'Test',
      Component: (_props: { key?: string }) => h('div', null),
    })

    OptionalPlugin()
    // @ts-expect-error - the component never gets the 'key' it requires
    Plugin()
    // @ts-expect-error - the component does not get 'key'
    Plugin({ key: 'custom' })
    // @ts-expect-error - the component does not get 'key'
    OptionalPlugin({ key: 'custom' })
  })

  it('should reject unknown props and infer the types of callbacks', () => {
    const [Plugin] = createPreactPlugin({
      name: 'Test',
      Component: (
        _props: DevtoolsPanelProps & { onSelect: (id: number) => void },
      ) => h('div', null),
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

  it('should require the plugin props that an index signature does not accept', () => {
    const [Plugin, NoOpPlugin] = createPreactPlugin({
      name: 'Test',
      Component: (_props: Record<string, number>) => h('div', null),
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
    const [Plugin] = createPreactPlugin({
      name: 'Test',
      Component: (_props: Record<string, unknown>) => h('div', null),
    })

    Plugin()
    Plugin({ other: 1 })
  })

  it('should check each plugin prop against the values of an index signature', () => {
    const [StringPlugin] = createPreactPlugin({
      name: 'Test',
      Component: (_props: Record<string, string>) => h('div', null),
    })
    const [MixedPlugin] = createPreactPlugin({
      name: 'Test',
      Component: (_props: Record<string, string | boolean>) => h('div', null),
    })
    const [AnyPlugin] = createPreactPlugin({
      name: 'Test',
      Component: (_props: Record<string, any>) => h('div', null),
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
    const [Plugin, NoOpPlugin] = createPreactPlugin({
      name: 'Test',
      Component: (_props: Record<string, never>) => h('div', null),
    })

    Plugin()
    NoOpPlugin()
    // @ts-expect-error - the component takes no props
    Plugin({ theme: 'dark' })
    // @ts-expect-error - the component takes no props
    NoOpPlugin({ other: 1 })
  })

  it('should keep each member of a union of props', () => {
    type UnionProps = DevtoolsPanelProps &
      ({ kind: 'text'; text: string } | { kind: 'count'; count: number })

    const [Plugin] = createPreactPlugin({
      name: 'Test',
      Component: (_props: UnionProps) => h('div', null),
    })

    Plugin({ kind: 'text', text: 'value' })
    Plugin({ kind: 'count', count: 1 })
    // @ts-expect-error - 'count' is required for this 'kind'
    Plugin({ kind: 'count', text: 'value' })
    // @ts-expect-error - one of the members is required
    Plugin()
  })

  it('should accept any props when the component does', () => {
    const [Plugin] = createPreactPlugin({
      name: 'Test',
      Component: (_props: any) => h('div', null),
    })

    Plugin()
    Plugin({ label: 'x' })
  })

  it('should return a plugin that the devtools accept', () => {
    // The parts of 'TanStackDevtoolsPreactPlugin' that the plugin sets
    interface AcceptedPlugin {
      name: string
      id?: string
      defaultOpen?: boolean
      render: (
        el: HTMLElement,
        props: TanStackDevtoolsPluginProps,
      ) => JSX.Element
    }

    const [Plugin, NoOpPlugin] = createPreactPlugin({
      name: 'Test',
      Component: PanelComponent,
    })

    expectTypeOf(Plugin({ extra: 'value' })).toExtend<AcceptedPlugin>()
    expectTypeOf(NoOpPlugin({ extra: 'value' })).toExtend<AcceptedPlugin>()
  })
})
