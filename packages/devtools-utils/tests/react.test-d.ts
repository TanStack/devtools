import { createElement } from 'react'
import { describe, expectTypeOf, it } from 'vitest'
import { createReactPanel, createReactPlugin } from '../src/react'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'
import type { JSX } from 'react'
import type { DevtoolsPanelProps } from '../src/react'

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

const PanelComponent = (_props: CustomProps): JSX.Element =>
  createElement('div')

describe('createReactPanel', () => {
  it('should type the panel props with the given component props', () => {
    const [Panel, NoOpPanel] = createReactPanel<CustomProps, CoreClass>(
      CoreClass,
    )

    expectTypeOf(Panel).parameter(0).toEqualTypeOf<CustomProps>()
    expectTypeOf(NoOpPanel).toEqualTypeOf<typeof Panel>()
  })

  it('should fall back to the plugin props when no component props are given', () => {
    const [Panel] = createReactPanel(CoreClass)

    expectTypeOf(Panel)
      .parameter(0)
      .toEqualTypeOf<TanStackDevtoolsPluginProps>()
  })

  it('should accept a core class with update', () => {
    class UpdatableCoreClass extends CoreClass {
      update(_props: TanStackDevtoolsPluginProps) {
        return true
      }
    }

    const [Panel] = createReactPanel(UpdatableCoreClass)

    expectTypeOf(Panel)
      .parameter(0)
      .toEqualTypeOf<TanStackDevtoolsPluginProps>()
  })

  it('should reject a core class whose update does not take the plugin props', () => {
    createReactPanel(
      // @ts-expect-error update must accept the plugin props
      class extends CoreClass {
        update(_props: number) {
          return true
        }
      },
    )
  })

  it('should reject a core class without mount and unmount', () => {
    // @ts-expect-error the core class must implement mount and unmount
    createReactPanel(class {})
  })
})

describe('createReactPlugin', () => {
  it('should render the component with the plugin props', () => {
    const [Plugin, NoOpPlugin] = createReactPlugin({
      name: 'Test',
      Component: () => createElement('div'),
    })

    expectTypeOf(Plugin().render).toEqualTypeOf<
      (el: HTMLElement, props: TanStackDevtoolsPluginProps) => JSX.Element
    >()
    expectTypeOf(NoOpPlugin).toEqualTypeOf<typeof Plugin>()
  })

  it('should require a component', () => {
    // @ts-expect-error the component is required
    createReactPlugin({ name: 'Test' })
  })

  it('should accept a component that returns any value React can render', () => {
    const condition = true as boolean
    const [Plugin] = createReactPlugin({
      name: 'Test',
      Component: ({ extra }: CustomProps) =>
        condition ? createElement('div', null, extra) : null,
    })

    Plugin({ extra: 'value' })
    // @ts-expect-error - 'extra' is required
    Plugin()
    createReactPlugin({ name: 'Test', Component: () => null })
    createReactPlugin({ name: 'Test', Component: () => undefined })
    createReactPlugin({ name: 'Test', Component: () => false })
    createReactPlugin({ name: 'Test', Component: () => 'text' })
    createReactPlugin({ name: 'Test', Component: () => 1 })
    createReactPlugin({ name: 'Test', Component: () => ['text', null] })
    createReactPlugin({
      name: 'Test',
      Component: (): ReadonlyArray<string> => ['text'],
    })
  })

  it('should reject a component that returns a value React cannot render', () => {
    // @ts-expect-error - an object cannot be rendered
    createReactPlugin({ name: 'Test', Component: () => ({ a: 1 }) })
    // @ts-expect-error - a promise is not supported, so neither is an async component
    createReactPlugin({ name: 'Test', Component: () => Promise.resolve(null) })
  })

  it('should infer the custom props from the component', () => {
    const [Plugin, NoOpPlugin] = createReactPlugin({
      name: 'Test',
      Component: PanelComponent,
    })

    expectTypeOf<Parameters<typeof Plugin>[0]>().toExtend<PluginCustomProps>()
    expectTypeOf<PluginCustomProps>().toExtend<Parameters<typeof Plugin>[0]>()
    expectTypeOf(NoOpPlugin).toEqualTypeOf<typeof Plugin>()
  })

  it('should accept props that override the plugin props', () => {
    const [Plugin, NoOpPlugin] = createReactPlugin({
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
    const [Plugin, NoOpPlugin] = createReactPlugin({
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
    const [Plugin, NoOpPlugin] = createReactPlugin({
      name: 'Test',
      Component: (_props: DevtoolsPanelProps & { label?: string }) =>
        createElement('div'),
    })

    Plugin()
    Plugin({})
    Plugin({ label: 'value' })
    NoOpPlugin()
    // @ts-expect-error - 'label' must be a string
    Plugin({ label: 1 })
  })

  it('should accept an inline component without types and a component without props', () => {
    const [InlinePlugin] = createReactPlugin({
      name: 'Test',
      Component: (props) => {
        expectTypeOf(props).toEqualTypeOf<DevtoolsPanelProps>()
        return createElement('div')
      },
    })
    const [EmptyPlugin] = createReactPlugin({
      name: 'Test',
      Component: () => createElement('div'),
    })

    InlinePlugin()
    InlinePlugin({ theme: 'dark' })
    EmptyPlugin()
    // @ts-expect-error - the component has no such prop
    InlinePlugin({ extra: 'value' })
  })

  it('should accept a component whose props can be undefined', () => {
    const [Plugin] = createReactPlugin({
      name: 'Test',
      Component: (_props?: DevtoolsPanelProps) => createElement('div'),
    })
    const [CustomPlugin] = createReactPlugin({
      name: 'Test',
      Component: (_props?: CustomProps) => createElement('div'),
    })

    Plugin()
    CustomPlugin({ extra: 'value' })
    // @ts-expect-error - 'extra' is required
    CustomPlugin()
  })

  it('should accept the panels of createReactPanel', () => {
    const [Panel] = createReactPanel(CoreClass)
    const [CustomPanel] = createReactPanel<CustomProps, CoreClass>(CoreClass)
    const [Plugin] = createReactPlugin({ name: 'Test', Component: Panel })
    const [CustomPlugin] = createReactPlugin({
      name: 'Test',
      Component: CustomPanel,
    })

    Plugin()
    CustomPlugin({ extra: 'value' })
    // @ts-expect-error - 'extra' is required
    CustomPlugin()
  })

  it('should require a plugin prop that does not accept what the devtools pass', () => {
    const [Plugin] = createReactPlugin({
      name: 'Test',
      Component: (_props: { theme?: 'dark'; devtoolsOpen: boolean }) =>
        createElement('div'),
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
    const [Plugin] = createReactPlugin({
      name: 'Test',
      Component: (_props: { theme?: undefined }) => createElement('div'),
    })

    Plugin({ theme: undefined })
    // @ts-expect-error - 'theme' is required
    Plugin()
  })

  it('should keep the known keys of props with an index signature', () => {
    interface IndexedProps extends CustomProps {
      [key: string]: unknown
    }

    const [Plugin] = createReactPlugin({
      name: 'Test',
      Component: (_props: IndexedProps) => createElement('div'),
    })

    Plugin({ extra: 'value', other: 1 })
    // @ts-expect-error - 'extra' is required
    Plugin({ other: 1 })
    // @ts-expect-error - an overridden plugin prop must keep its type
    Plugin({ extra: 'value', theme: 'blue' })
  })

  it('should reject an undefined plugin prop unless the component accepts it', () => {
    const [Plugin, NoOpPlugin] = createReactPlugin({
      name: 'Test',
      Component: PanelComponent,
    })
    const [OptionalPlugin] = createReactPlugin({
      name: 'Test',
      Component: (_props: Partial<DevtoolsPanelProps>) => createElement('div'),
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
    const [Plugin, NoOpPlugin] = createReactPlugin({
      name: 'Test',
      Component: (_props: DevtoolsPanelProps) => createElement('div'),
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

    const [Plugin] = createReactPlugin({
      name: 'Test',
      Component: (_props: UnionProps) => createElement('div'),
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
    const [Plugin] = createReactPlugin({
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

  it('should reject a key, since React does not pass it to the component', () => {
    const [Plugin] = createReactPlugin({
      name: 'Test',
      Component: (_props: { key: string }) => createElement('div'),
    })
    const [OptionalPlugin] = createReactPlugin({
      name: 'Test',
      Component: (_props: { key?: string }) => createElement('div'),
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
    const [Plugin] = createReactPlugin({
      name: 'Test',
      Component: (
        _props: DevtoolsPanelProps & { onSelect: (id: number) => void },
      ) => createElement('div'),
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
    const [Plugin, NoOpPlugin] = createReactPlugin({
      name: 'Test',
      Component: (_props: Record<string, number>) => createElement('div'),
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
    const [Plugin] = createReactPlugin({
      name: 'Test',
      Component: (_props: Record<string, unknown>) => createElement('div'),
    })

    Plugin()
    Plugin({ other: 1 })
  })

  it('should check each plugin prop against the values of an index signature', () => {
    const [StringPlugin] = createReactPlugin({
      name: 'Test',
      Component: (_props: Record<string, string>) => createElement('div'),
    })
    const [MixedPlugin] = createReactPlugin({
      name: 'Test',
      Component: (_props: Record<string, string | boolean>) =>
        createElement('div'),
    })
    const [AnyPlugin] = createReactPlugin({
      name: 'Test',
      Component: (_props: Record<string, any>) => createElement('div'),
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
    const [Plugin, NoOpPlugin] = createReactPlugin({
      name: 'Test',
      Component: (_props: Record<string, never>) => createElement('div'),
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

    const [Plugin] = createReactPlugin({
      name: 'Test',
      Component: (_props: UnionProps) => createElement('div'),
    })

    Plugin({ kind: 'text', text: 'value' })
    Plugin({ kind: 'count', count: 1 })
    // @ts-expect-error - 'count' is required for this 'kind'
    Plugin({ kind: 'count', text: 'value' })
    // @ts-expect-error - one of the members is required
    Plugin()
  })

  it('should accept any props when the component does', () => {
    const [Plugin] = createReactPlugin({
      name: 'Test',
      Component: (_props: any) => createElement('div'),
    })

    Plugin()
    Plugin({ label: 'x' })
  })

  it('should return a plugin that the devtools accept', () => {
    // The parts of 'TanStackDevtoolsReactPlugin' that the plugin sets
    interface AcceptedPlugin {
      name: string
      id?: string
      defaultOpen?: boolean
      render: (
        el: HTMLElement,
        props: TanStackDevtoolsPluginProps,
      ) => JSX.Element
    }

    const [Plugin, NoOpPlugin] = createReactPlugin({
      name: 'Test',
      Component: PanelComponent,
    })

    expectTypeOf(Plugin({ extra: 'value' })).toExtend<AcceptedPlugin>()
    expectTypeOf(NoOpPlugin({ extra: 'value' })).toExtend<AcceptedPlugin>()
  })
})
