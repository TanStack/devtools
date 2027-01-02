import { describe, expectTypeOf, it } from 'vitest'
import {
  constructCoreClass,
  createSolidPanel,
  createSolidPlugin,
} from '../src/solid'
import type { JSX } from '@solidjs/web'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'
import type { ClassType, DevtoolsPanelProps } from '../src/solid'

interface CustomProps extends DevtoolsPanelProps {
  extra: string
}

interface PluginCustomProps extends Partial<DevtoolsPanelProps> {
  extra: string
}

const PanelComponent = (_props: CustomProps): JSX.Element => null

const importFn = () =>
  Promise.resolve({
    default: (_props: TanStackDevtoolsPluginProps): JSX.Element => null,
  })

describe('constructCoreClass', () => {
  it('should return a core class and a no-op class usable in its place', () => {
    const [DevtoolsCore, NoOpDevtoolsCore] = constructCoreClass(importFn)

    expectTypeOf(DevtoolsCore).toEqualTypeOf<ClassType>()
    expectTypeOf(NoOpDevtoolsCore).toExtend<ClassType>()
  })

  it('should update the props in place and tell whether they were applied', () => {
    const [DevtoolsCore] = constructCoreClass(importFn)

    expectTypeOf(new DevtoolsCore().update).toEqualTypeOf<
      (props: TanStackDevtoolsPluginProps) => boolean
    >()
  })
})

describe('createSolidPanel', () => {
  it('should type the panel props with the given component props', () => {
    const [DevtoolsCore] = constructCoreClass(importFn)
    const [Panel, NoOpPanel] = createSolidPanel<CustomProps>(DevtoolsCore)

    expectTypeOf(Panel).parameter(0).toEqualTypeOf<CustomProps>()
    expectTypeOf(NoOpPanel).toEqualTypeOf<typeof Panel>()
  })
})

describe('createSolidPlugin', () => {
  it('should render the component with the plugin props', () => {
    const [Plugin, NoOpPlugin] = createSolidPlugin({
      name: 'Test',
      Component: () => null,
    })

    expectTypeOf(Plugin().render).toEqualTypeOf<
      (el: HTMLElement, props: TanStackDevtoolsPluginProps) => JSX.Element
    >()
    expectTypeOf(NoOpPlugin).toEqualTypeOf<typeof Plugin>()
  })

  it('should require a component', () => {
    // @ts-expect-error the component is required
    createSolidPlugin({ name: 'Test' })
  })

  it('should infer the custom props from the component', () => {
    const [Plugin, NoOpPlugin] = createSolidPlugin({
      name: 'Test',
      Component: PanelComponent,
    })

    expectTypeOf<Parameters<typeof Plugin>[0]>().toExtend<PluginCustomProps>()
    expectTypeOf<PluginCustomProps>().toExtend<Parameters<typeof Plugin>[0]>()
    expectTypeOf(NoOpPlugin).toEqualTypeOf<typeof Plugin>()
  })

  it('should accept props that override the plugin props', () => {
    const [Plugin, NoOpPlugin] = createSolidPlugin({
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
    const [Plugin, NoOpPlugin] = createSolidPlugin({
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
    const [Plugin, NoOpPlugin] = createSolidPlugin({
      name: 'Test',
      Component: (_props: DevtoolsPanelProps & { label?: string }) => null,
    })

    Plugin()
    Plugin({})
    Plugin({ label: 'value' })
    NoOpPlugin()
    // @ts-expect-error - 'label' must be a string
    Plugin({ label: 1 })
  })

  it('should accept an inline component without types and a component without props', () => {
    const [InlinePlugin] = createSolidPlugin({
      name: 'Test',
      Component: (props) => {
        expectTypeOf(props).toEqualTypeOf<DevtoolsPanelProps>()
        return null
      },
    })
    const [EmptyPlugin] = createSolidPlugin({
      name: 'Test',
      Component: () => null,
    })

    InlinePlugin()
    InlinePlugin({ theme: 'dark' })
    EmptyPlugin()
    // @ts-expect-error - the component has no such prop
    InlinePlugin({ extra: 'value' })
  })

  it('should accept a component whose props can be undefined', () => {
    const [Plugin] = createSolidPlugin({
      name: 'Test',
      Component: (_props?: DevtoolsPanelProps) => null,
    })
    const [CustomPlugin] = createSolidPlugin({
      name: 'Test',
      Component: (_props?: CustomProps) => null,
    })

    Plugin()
    CustomPlugin({ extra: 'value' })
    // @ts-expect-error - 'extra' is required
    CustomPlugin()
  })

  it('should accept the panels of createSolidPanel', () => {
    const [DevtoolsCore] = constructCoreClass(importFn)
    const [Panel] = createSolidPanel(DevtoolsCore)
    const [CustomPanel] = createSolidPanel<CustomProps>(DevtoolsCore)
    const [Plugin] = createSolidPlugin({ name: 'Test', Component: Panel })
    const [CustomPlugin] = createSolidPlugin({
      name: 'Test',
      Component: CustomPanel,
    })

    Plugin()
    CustomPlugin({ extra: 'value' })
    // @ts-expect-error - 'extra' is required
    CustomPlugin()
  })

  it('should require a plugin prop that does not accept what the devtools pass', () => {
    const [Plugin] = createSolidPlugin({
      name: 'Test',
      Component: (_props: { theme?: 'dark'; devtoolsOpen: boolean }) => null,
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
    const [Plugin] = createSolidPlugin({
      name: 'Test',
      Component: (_props: { theme?: undefined }) => null,
    })

    Plugin({ theme: undefined })
    // @ts-expect-error - 'theme' is required
    Plugin()
  })

  it('should keep the known keys of props with an index signature', () => {
    interface IndexedProps extends CustomProps {
      [key: string]: unknown
    }

    const [Plugin] = createSolidPlugin({
      name: 'Test',
      Component: (_props: IndexedProps) => null,
    })

    Plugin({ extra: 'value', other: 1 })
    // @ts-expect-error - 'extra' is required
    Plugin({ other: 1 })
    // @ts-expect-error - an overridden plugin prop must keep its type
    Plugin({ extra: 'value', theme: 'blue' })
  })

  it('should reject an undefined plugin prop unless the component accepts it', () => {
    const [Plugin, NoOpPlugin] = createSolidPlugin({
      name: 'Test',
      Component: PanelComponent,
    })
    const [OptionalPlugin] = createSolidPlugin({
      name: 'Test',
      Component: (_props: Partial<DevtoolsPanelProps>) => null,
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
    const [Plugin, NoOpPlugin] = createSolidPlugin({
      name: 'Test',
      Component: (_props: DevtoolsPanelProps) => null,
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

    const [Plugin] = createSolidPlugin({
      name: 'Test',
      Component: (_props: UnionProps) => null,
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
    const [Plugin] = createSolidPlugin({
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

  it('should accept a key, since Solid passes it to the component', () => {
    const [Plugin] = createSolidPlugin({
      name: 'Test',
      Component: (_props: { key: string }) => null,
    })

    Plugin({ key: 'custom' })
  })

  it('should reject unknown props and infer the types of callbacks', () => {
    const [Plugin] = createSolidPlugin({
      name: 'Test',
      Component: (
        _props: DevtoolsPanelProps & { onSelect: (id: number) => void },
      ) => null,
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
    const [Plugin, NoOpPlugin] = createSolidPlugin({
      name: 'Test',
      Component: (_props: Record<string, number>) => null,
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
    const [Plugin] = createSolidPlugin({
      name: 'Test',
      Component: (_props: Record<string, unknown>) => null,
    })

    Plugin()
    Plugin({ other: 1 })
  })

  it('should check each plugin prop against the values of an index signature', () => {
    const [StringPlugin] = createSolidPlugin({
      name: 'Test',
      Component: (_props: Record<string, string>) => null,
    })
    const [MixedPlugin] = createSolidPlugin({
      name: 'Test',
      Component: (_props: Record<string, string | boolean>) => null,
    })
    const [AnyPlugin] = createSolidPlugin({
      name: 'Test',
      Component: (_props: Record<string, any>) => null,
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
    const [Plugin, NoOpPlugin] = createSolidPlugin({
      name: 'Test',
      Component: (_props: Record<string, never>) => null,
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

    const [Plugin] = createSolidPlugin({
      name: 'Test',
      Component: (_props: UnionProps) => null,
    })

    Plugin({ kind: 'text', text: 'value' })
    Plugin({ kind: 'count', count: 1 })
    // @ts-expect-error - 'count' is required for this 'kind'
    Plugin({ kind: 'count', text: 'value' })
    // @ts-expect-error - one of the members is required
    Plugin()
  })

  it('should accept any props when the component does', () => {
    const [Plugin] = createSolidPlugin({
      name: 'Test',
      Component: (_props: any) => null,
    })

    Plugin()
    Plugin({ label: 'x' })
  })

  it('should return a plugin that the devtools accept', () => {
    // The parts of 'TanStackDevtoolsSolidPlugin' that the plugin sets
    interface AcceptedPlugin {
      name: string
      id?: string
      defaultOpen?: boolean
      render: (
        el: HTMLElement,
        props: TanStackDevtoolsPluginProps,
      ) => JSX.Element
    }

    const [Plugin, NoOpPlugin] = createSolidPlugin({
      name: 'Test',
      Component: PanelComponent,
    })

    expectTypeOf(Plugin({ extra: 'value' })).toExtend<AcceptedPlugin>()
    expectTypeOf(NoOpPlugin({ extra: 'value' })).toExtend<AcceptedPlugin>()
  })
})
