import { Input, input, model, numberAttribute } from '@angular/core'
import { describe, expectTypeOf, it } from 'vitest'
import { createAngularPanel, createAngularPlugin } from '../src/angular'
import type { Type } from '@angular/core'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'
import type {
  DevtoolsPanelProps,
  DevtoolsPluginProps,
  TanStackDevtoolsAngularPluginRender,
  TanStackDevtoolsAngularPluginRenderFn,
} from '../src/angular'

interface CustomProps extends DevtoolsPanelProps {
  extra: string
}

class CoreClass {
  constructor(_props: TanStackDevtoolsPluginProps) {}
  mount<T extends HTMLElement>(_el: T, _props: TanStackDevtoolsPluginProps) {}
  unmount() {}
}

class TestComponent {}

class SignalComponent {
  label = input.required<string>()
  size = input(1)
  note = input<string>()
  count = input(0, { transform: (value: string | number) => Number(value) })
  id = input.required({ transform: (value: number) => String(value) })
  expanded = model(false)
  selected = model.required<number>()
  onSelect = input<(id: number) => void>()
}

class DecoratorComponent {
  @Input() label = ''
  @Input({ transform: numberAttribute }) count = 0
}

const loadModule = () =>
  Promise.resolve({ TestComponent, default: TestComponent })

interface OptionalPluginProps extends Partial<TanStackDevtoolsPluginProps> {
  [key: string]: any
}

interface CustomInputs extends OptionalPluginProps {
  extra: string
}

type PluginInputs<T> = T | (() => T)

// Exported, so 'tsc' also checks that its return type can be written to a declaration file.
export function createLocalPlugin() {
  class LocalComponent {
    label = input('')
    private secret = ''

    get state() {
      return this.secret
    }
  }

  return createAngularPlugin({ name: 'Test', render: LocalComponent })
}

describe('createAngularPanel', () => {
  it('should type the panel as a render function with the given component props', () => {
    const [Panel] = createAngularPanel<CustomProps, CoreClass>(CoreClass)

    expectTypeOf(Panel).toEqualTypeOf<
      () => TanStackDevtoolsAngularPluginRenderFn<CustomProps>
    >()
  })

  it('should type the no-op panel the same as the panel', () => {
    const [Panel, NoOpPanel] = createAngularPanel<CustomProps, CoreClass>(
      CoreClass,
    )

    expectTypeOf(NoOpPanel).toEqualTypeOf<typeof Panel>()
  })

  it('should accept a core class with an update', () => {
    class UpdatableCoreClass extends CoreClass {
      update(_props: TanStackDevtoolsPluginProps) {
        return true
      }
    }

    createAngularPanel<CustomProps, UpdatableCoreClass>(UpdatableCoreClass)
  })

  it('should accept a core class without an update', () => {
    createAngularPanel<CustomProps, CoreClass>(CoreClass)
  })

  it('should reject a core class with an update of another type', () => {
    class InvalidCoreClass extends CoreClass {
      update(_props: TanStackDevtoolsPluginProps) {
        return 'updated'
      }
    }

    // @ts-expect-error - 'update' must return a boolean or nothing
    createAngularPanel<CustomProps, InvalidCoreClass>(InvalidCoreClass)
  })

  it('should accept a lazily imported core class', () => {
    createAngularPanel<CustomProps, CoreClass>(() => Promise.resolve(CoreClass))
  })
})

describe('createAngularPlugin', () => {
  it('should type the plugin inputs with the given props', () => {
    const [Plugin] = createAngularPlugin<
      DevtoolsPluginProps & { extra: string }
    >({
      name: 'Test',
      render: () => null,
    })

    expectTypeOf(Plugin)
      .parameter(0)
      .toEqualTypeOf<PluginInputs<CustomInputs>>()
    expectTypeOf(Plugin({ extra: 'value' }))
      .toHaveProperty('render')
      .toEqualTypeOf<TanStackDevtoolsAngularPluginRender<DevtoolsPluginProps>>()
  })

  it('should accept inputs without the plugin props', () => {
    const [Plugin, NoOpPlugin] = createAngularPlugin<CustomProps>({
      name: 'Test',
      render: TestComponent,
    })

    Plugin({ extra: 'value' })
    Plugin(() => ({ extra: 'value' }))
    NoOpPlugin({ extra: 'value' })
    NoOpPlugin(() => ({ extra: 'value' }))
  })

  it('should accept inputs that override the plugin props', () => {
    const [Plugin] = createAngularPlugin<CustomProps>({
      name: 'Test',
      render: TestComponent,
    })

    Plugin({ extra: 'value', theme: 'dark' })
    Plugin(() => ({ extra: 'value', devtoolsOpen: true }))
    // @ts-expect-error - an overridden plugin prop must keep its type
    Plugin({ extra: 'value', theme: 'blue' })
    // @ts-expect-error - an overridden plugin prop must keep its type
    Plugin(() => ({ extra: 'value', devtoolsOpen: 'open' }))
  })

  it('should require the declared inputs', () => {
    const [Plugin, NoOpPlugin] = createAngularPlugin<CustomProps>({
      name: 'Test',
      render: TestComponent,
    })

    // @ts-expect-error - 'extra' is required
    Plugin()
    // @ts-expect-error - 'extra' is required
    Plugin(undefined)
    // @ts-expect-error - 'extra' is required
    NoOpPlugin()
    // @ts-expect-error - 'extra' is required
    Plugin({})
    // @ts-expect-error - 'extra' is required
    Plugin(() => ({ theme: 'dark' as const }))
    // @ts-expect-error - 'extra' must be a string
    Plugin({ extra: 1 })
    // @ts-expect-error - 'extra' is required
    NoOpPlugin({})
  })

  it('should require a plugin prop that does not accept what the devtools pass', () => {
    interface DarkProps extends DevtoolsPluginProps {
      theme: 'dark'
      visible: boolean
    }

    interface DarkInputs extends OptionalPluginProps {
      theme: 'dark'
      visible: boolean
    }

    const [Plugin] = createAngularPlugin<DarkProps>({
      name: 'Test',
      render: TestComponent,
    })

    expectTypeOf(Plugin).parameter(0).toEqualTypeOf<PluginInputs<DarkInputs>>()
    // @ts-expect-error - the devtools can pass another theme
    Plugin({ visible: true })
    // @ts-expect-error - the devtools can pass 'undefined' for 'visible'
    Plugin(() => ({ theme: 'dark' as const }))
  })

  it('should accept an explicit undefined for a required plugin prop that is optional in the inputs', () => {
    interface VisibleProps extends DevtoolsPluginProps {
      visible?: true
    }

    const [Plugin, NoOpPlugin] = createAngularPlugin<VisibleProps>({
      name: 'Test',
      render: TestComponent,
    })

    Plugin({ visible: undefined })
    NoOpPlugin(() => ({ visible: undefined }))
    // @ts-expect-error - the devtools can pass 'false' for 'visible'
    Plugin({})
  })

  it('should require a plugin prop that the index signature does not accept', () => {
    const [Plugin, NoOpPlugin] = createAngularPlugin<{
      theme: 'light' | 'dark'
      devtoolsOpen: boolean
      [key: string]: string | boolean
    }>({ name: 'Test', render: TestComponent })

    Plugin({ visible: true })
    Plugin(() => ({ other: 'value', visible: true }))
    // @ts-expect-error - the devtools can pass 'undefined' for 'visible'
    Plugin()
    // @ts-expect-error - the devtools can pass 'undefined' for 'visible'
    Plugin({ other: 'value' })
    // @ts-expect-error - the devtools can pass 'undefined' for 'visible'
    NoOpPlugin(() => ({ other: 'value' }))
  })

  it('should keep each member of a union of inputs', () => {
    const [Plugin] = createAngularPlugin<
      DevtoolsPluginProps &
        ({ kind: 'text'; theme: 'dark' } | { kind: 'count'; count: number })
    >({ name: 'Test', render: TestComponent })

    Plugin({ kind: 'text', theme: 'dark' })
    Plugin(() => ({ kind: 'count', count: 1 }))
    // @ts-expect-error - 'theme' is required for this 'kind'
    Plugin({ kind: 'text' })
    // @ts-expect-error - 'count' is required for this 'kind'
    Plugin({ kind: 'count' })
  })

  it('should reject an undefined plugin prop unless the inputs accept it', () => {
    interface AcceptingProps extends DevtoolsPluginProps {
      theme: any
    }

    const [Plugin, NoOpPlugin] = createAngularPlugin<CustomProps>({
      name: 'Test',
      render: TestComponent,
    })
    const [AcceptingPlugin] = createAngularPlugin<AcceptingProps>({
      name: 'Test',
      render: TestComponent,
    })
    const theme = undefined as 'light' | 'dark' | undefined
    const visibleProps: { visible?: boolean } = {}
    const optionalProps: { theme?: 'light' | 'dark'; visible?: boolean } = {}

    Plugin({ extra: 'value', visible: undefined })
    Plugin(() => ({ extra: 'value', visible: undefined }))
    Plugin({ extra: 'value', ...visibleProps })
    Plugin(() => ({ extra: 'value', ...visibleProps }))
    AcceptingPlugin({ theme })
    AcceptingPlugin(() => ({ theme: undefined }))
    AcceptingPlugin(optionalProps)
    // @ts-expect-error - 'theme' must not be undefined
    Plugin({ extra: 'value', theme: undefined })
    // @ts-expect-error - 'theme' must not be undefined
    Plugin(() => ({ extra: 'value', theme: undefined }))
    // @ts-expect-error - 'theme' can be undefined
    Plugin({ extra: 'value', theme })
    // @ts-expect-error - 'theme' can be undefined
    Plugin(() => ({ extra: 'value', theme }))
    // @ts-expect-error - 'theme' can be undefined
    Plugin({ extra: 'value', ...optionalProps })
    // @ts-expect-error - 'theme' can be undefined
    Plugin(() => ({ extra: 'value', ...optionalProps }))
    // @ts-expect-error - 'devtoolsOpen' must not be undefined
    NoOpPlugin({ extra: 'value', devtoolsOpen: undefined })
    // @ts-expect-error - 'devtoolsOpen' must not be undefined
    NoOpPlugin(() => ({ extra: 'value', devtoolsOpen: undefined }))
  })

  it('should check the plugin props when no inputs are declared', () => {
    const [Plugin] = createAngularPlugin({
      name: 'Test',
      render: TestComponent,
    })
    const anyInputs: Record<string, any> = {}

    Plugin(undefined)
    Plugin(anyInputs)
    Plugin(() => anyInputs)
    Plugin(() => ({ theme: 'dark' }))
    // @ts-expect-error - 'theme' must not be undefined
    Plugin({ theme: undefined })
    // @ts-expect-error - 'theme' must not be undefined
    Plugin(() => ({ theme: undefined }))
    // @ts-expect-error - an overridden plugin prop must keep its type
    Plugin(() => ({ theme: 'blue' }))
  })

  it('should check an undefined plugin prop against each member of a union of inputs', () => {
    const [Plugin] = createAngularPlugin<
      { devtoolsOpen: boolean; [key: string]: any } & (
        | { kind: 'optional'; theme: any }
        | { kind: 'required'; theme: 'light' | 'dark' }
      )
    >({ name: 'Test', render: TestComponent })

    Plugin({ kind: 'optional', theme: undefined })
    Plugin(() => ({ kind: 'optional', theme: undefined }))
    Plugin({ kind: 'required' })
    Plugin(() => ({ kind: 'required', theme: 'dark' }))
    // @ts-expect-error - 'theme' must not be undefined for this 'kind'
    Plugin({ kind: 'required', theme: undefined })
    // @ts-expect-error - 'theme' must not be undefined for this 'kind'
    Plugin(() => ({ kind: 'required', theme: undefined }))
  })

  it('should check an undefined plugin prop in each member of a union of passed inputs', () => {
    const [Plugin] = createAngularPlugin<CustomProps>({
      name: 'Test',
      render: TestComponent,
    })
    const condition = true as boolean
    const validInputs = { extra: 'value' } as
      | { extra: string; theme: 'dark' }
      | { extra: string }
    const invalidInputs = { extra: 'value' } as
      | { extra: string; theme: undefined }
      | { extra: string }
    const mixedInputs = { extra: 'value' } as PluginInputs<{ extra: string }>
    const invalidMixedInputs = { extra: 'value' } as
      | { extra: string }
      | (() => { extra: string; theme: undefined })

    Plugin(validInputs)
    Plugin(() => validInputs)
    Plugin(mixedInputs)
    Plugin(condition ? { extra: 'value', theme: 'dark' } : { extra: 'value' })
    Plugin(() =>
      condition ? { extra: 'value', theme: 'dark' } : { extra: 'value' },
    )
    // @ts-expect-error - 'theme' can be undefined
    Plugin(invalidInputs)
    // @ts-expect-error - 'theme' can be undefined
    Plugin(() => invalidInputs)
    // @ts-expect-error - 'theme' can be undefined
    Plugin(invalidMixedInputs)
  })

  it('should infer the types of callbacks in the inputs', () => {
    interface CallbackProps extends DevtoolsPluginProps {
      onSelect: (id: number) => void
    }

    const [Plugin] = createAngularPlugin<CallbackProps>({
      name: 'Test',
      render: TestComponent,
    })

    Plugin({
      theme: 'dark',
      onSelect: (id) => expectTypeOf(id).toEqualTypeOf<number>(),
    })
    Plugin(() => ({
      theme: 'dark',
      onSelect: (id) => expectTypeOf(id).toEqualTypeOf<number>(),
    }))
  })

  it('should return a plugin that the devtools accept when it declares inputs', () => {
    // The parts of 'TanStackDevtoolsAngularPlugin' that depend on the inputs
    interface AcceptedPlugin {
      name: string
      render: TanStackDevtoolsAngularPluginRender<DevtoolsPluginProps>
      inputs?: Record<string, any> | (() => Record<string, any>)
    }

    const [Panel] = createAngularPanel<CustomProps, CoreClass>(CoreClass)
    const [Plugin, NoOpPlugin] = createAngularPlugin({
      name: 'Test',
      render: Panel,
    })

    const [SignalPlugin] = createAngularPlugin({
      name: 'Test',
      render: SignalComponent,
    })

    expectTypeOf(SignalPlugin({ label: 'x' })).toExtend<AcceptedPlugin>()
    expectTypeOf(Plugin({ extra: 'value' })).toExtend<AcceptedPlugin>()
    expectTypeOf(NoOpPlugin({ extra: 'value' })).toExtend<AcceptedPlugin>()
  })

  it('should accept a call without inputs when none are required', () => {
    interface OptionalProps extends DevtoolsPluginProps {
      extra?: string
    }

    const [Plugin, NoOpPlugin] = createAngularPlugin<OptionalProps>({
      name: 'Test',
      render: TestComponent,
    })

    Plugin()
    Plugin({ extra: 'value' })
    NoOpPlugin()
  })

  it('should accept any inputs when none are declared', () => {
    const [Plugin] = createAngularPlugin({
      name: 'Test',
      render: TestComponent,
    })

    Plugin()
    Plugin({ label: 'x' })
    Plugin(() => ({ label: 'x' }))
  })

  it('should infer the inputs of a component from its signal inputs', () => {
    const [Plugin, NoOpPlugin] = createAngularPlugin({
      name: 'Test',
      render: SignalComponent,
    })

    Plugin({
      label: 'x',
      size: 2,
      note: undefined,
      count: '1',
      id: 1,
      expanded: true,
      selected: 1,
      onSelect: (id) => expectTypeOf(id).toEqualTypeOf<number>(),
    })
    Plugin(() => ({
      label: 'x',
      count: '1',
      onSelect: (id) => expectTypeOf(id).toEqualTypeOf<number>(),
    }))
    NoOpPlugin({ label: 'x' })
    expectTypeOf(NoOpPlugin).toEqualTypeOf<typeof Plugin>()
    // @ts-expect-error - 'label' must be a string
    Plugin({ label: 1 })
    // @ts-expect-error - 'label' must be a string
    Plugin(() => ({ label: 1 }))
    // @ts-expect-error - 'count' takes a string or a number before its transform
    Plugin({ count: true })
    // @ts-expect-error - 'id' takes a number before its transform
    Plugin({ id: 'x' })
    // @ts-expect-error - 'expanded' must be a boolean
    Plugin({ expanded: 'x' })
    // @ts-expect-error - 'selected' must be a number
    Plugin({ selected: 'x' })
    // @ts-expect-error - 'label' must be a string
    NoOpPlugin({ label: 1 })
  })

  it('should reject an input that the component does not have', () => {
    const [Plugin, NoOpPlugin] = createAngularPlugin({
      name: 'Test',
      render: SignalComponent,
    })
    const sharedInputs = { label: 'x', other: 1 }
    const anyInputs: Record<string, any> = {}

    Plugin(sharedInputs)
    Plugin(() => sharedInputs)
    Plugin(anyInputs)
    Plugin(() => anyInputs)
    // @ts-expect-error - 'labels' is not an input
    Plugin({ labels: 'x' })
    // @ts-expect-error - 'labels' is not an input
    Plugin({ size: 2, labels: 'x' })
    // @ts-expect-error - 'labels' is not an input
    Plugin(() => ({ labels: 'x' }))
    // @ts-expect-error - 'labels' is not an input
    NoOpPlugin({ labels: 'x' })
  })

  it('should not require an input, since its type does not tell whether it is required', () => {
    const [Plugin, NoOpPlugin] = createAngularPlugin({
      name: 'Test',
      render: SignalComponent,
    })

    Plugin()
    Plugin({})
    Plugin(() => ({ theme: 'dark' }))
    NoOpPlugin()
  })

  it('should infer the inputs of a component that is returned or loaded', () => {
    const load = () =>
      Promise.resolve({ SignalComponent, default: SignalComponent })
    const [Plugin] = createAngularPlugin({
      name: 'Test',
      render: SignalComponent,
    })
    const [ReturnPlugin] = createAngularPlugin({
      name: 'Test',
      render: () => SignalComponent,
    })
    const [ModulePlugin] = createAngularPlugin({
      name: 'Test',
      render: () => load(),
    })
    const [ThenPlugin] = createAngularPlugin({
      name: 'Test',
      render: () => load().then((m) => m.SignalComponent),
    })
    const [AsyncPlugin] = createAngularPlugin({
      name: 'Test',
      render: async () => (await load()).SignalComponent,
    })
    const [NullablePlugin] = createAngularPlugin({
      name: 'Test',
      render: () =>
        load().then((m) => (Math.random() ? m.SignalComponent : null)),
    })

    expectTypeOf(ReturnPlugin).toEqualTypeOf<typeof Plugin>()
    expectTypeOf(ModulePlugin).toEqualTypeOf<typeof Plugin>()
    expectTypeOf(ThenPlugin).toEqualTypeOf<typeof Plugin>()
    expectTypeOf(AsyncPlugin).toEqualTypeOf<typeof Plugin>()
    expectTypeOf(NullablePlugin).toEqualTypeOf<typeof Plugin>()
    ThenPlugin({ label: 'x' })
    // @ts-expect-error - 'labels' is not an input
    ReturnPlugin({ labels: 'x' })
    // @ts-expect-error - 'labels' is not an input
    ModulePlugin({ labels: 'x' })
    // @ts-expect-error - 'labels' is not an input
    ThenPlugin({ labels: 'x' })
    // @ts-expect-error - 'label' must be a string
    ThenPlugin({ label: 1 })
    // @ts-expect-error - 'labels' is not an input
    AsyncPlugin({ labels: 'x' })
    // @ts-expect-error - 'labels' is not an input
    NullablePlugin({ labels: 'x' })
  })

  it('should infer the inputs of a component declared in an exported function', () => {
    const [Plugin] = createLocalPlugin()

    Plugin({ label: 'x' })
    // @ts-expect-error - 'label' must be a string
    Plugin({ label: 1 })
  })

  it('should infer the inputs from a module with any other exports', () => {
    const [Plugin] = createAngularPlugin({
      name: 'Test',
      render: () =>
        Promise.resolve({ default: SignalComponent, expected: true }),
    })

    Plugin({ label: 'x' })
    // @ts-expect-error - 'label' must be a string
    Plugin({ label: 1 })
    // @ts-expect-error - 'labels' is not an input
    Plugin({ labels: 'x' })
  })

  it('should accept any inputs of a component with decorator inputs only', () => {
    const [Plugin] = createAngularPlugin({
      name: 'Test',
      render: DecoratorComponent,
    })

    Plugin({ label: 'x', count: '1', other: 1 })
    Plugin(() => ({ count: '1', other: 1 }))
  })

  it('should accept any value for a property that can be a decorator input', () => {
    class MixedComponent extends DecoratorComponent {
      size = input(1)
      @Input() data: any
      @Input() protected hidden = ''
      @Input() private secret = ''
      protected hiddenSize = input(1)

      get state() {
        return this.hidden + this.secret
      }
    }

    const [Plugin] = createAngularPlugin({
      name: 'Test',
      render: MixedComponent,
    })

    Plugin({ size: 2, count: '1', data: 1 })
    Plugin({ hidden: 'x', secret: 'x', hiddenSize: 2 })
    Plugin(() => ({ hidden: 'x' }))
    // @ts-expect-error - 'size' must be a number
    Plugin({ size: 'x', hidden: 'x' })
    // The names of its hidden properties are not known
    Plugin({ other: 1 })
  })

  it('should accept an input with an alias when it is declared in the type argument', () => {
    class AliasComponent {
      label = input('', { alias: 'text' })
    }

    const [Plugin] = createAngularPlugin({
      name: 'Test',
      render: AliasComponent,
    })
    const [DeclaredPlugin] = createAngularPlugin<
      DevtoolsPluginProps & { text: string }
    >({ name: 'Test', render: AliasComponent })

    DeclaredPlugin({ text: 'x' })
    // @ts-expect-error - the type of an input does not have its alias
    Plugin({ text: 'x' })
  })

  it('should check the plugin props against the signal inputs of the same name', () => {
    class WiderComponent {
      theme = input<'light' | 'dark' | 'system'>('system')
      visible = input(true)
      devtoolsOpen = input.required<boolean>()
    }
    class OptionalComponent {
      theme = input<'light' | 'dark'>()
    }
    class DarkComponent {
      theme = input.required<'dark'>()
    }

    const [WiderPlugin] = createAngularPlugin({
      name: 'Test',
      render: WiderComponent,
    })
    const [OptionalPlugin] = createAngularPlugin({
      name: 'Test',
      render: OptionalComponent,
    })
    const [DarkPlugin] = createAngularPlugin({
      name: 'Test',
      render: DarkComponent,
    })

    WiderPlugin()
    WiderPlugin({ theme: 'system', visible: undefined })
    OptionalPlugin({ theme: undefined })
    DarkPlugin({ theme: 'dark' })
    // @ts-expect-error - 'theme' must not be undefined
    WiderPlugin({ theme: undefined })
    // @ts-expect-error - the devtools can pass another theme
    DarkPlugin()
  })

  it('should infer the inputs of each component that the render can provide', () => {
    const condition = true as boolean
    const functionalComponent = () => () => {}

    class OtherComponent {
      other = input(1)
    }

    const [Plugin] = createAngularPlugin({
      name: 'Test',
      render: condition ? SignalComponent : OtherComponent,
    })
    const [DecoratorPlugin] = createAngularPlugin({
      name: 'Test',
      render: () =>
        Promise.resolve(condition ? SignalComponent : DecoratorComponent),
    })
    const [FunctionalPlugin] = createAngularPlugin({
      name: 'Test',
      render: () =>
        Promise.resolve().then(() =>
          condition ? SignalComponent : functionalComponent,
        ),
    })

    Plugin({ label: 'x' })
    Plugin({ other: 2 })
    DecoratorPlugin({ unknown: 1 })
    FunctionalPlugin({ unknown: 1 })
    // @ts-expect-error - 'labels' is not an input of either component
    Plugin({ labels: 'x' })
  })

  it('should accept any inputs when the type of the component is not known', () => {
    const anyComponent: any = SignalComponent
    const anyType: Type<any> = SignalComponent
    const unknownType: Type<unknown> = SignalComponent

    createAngularPlugin({ name: 'Test', render: anyComponent })[0]({ other: 1 })
    createAngularPlugin({ name: 'Test', render: anyType })[0]({ other: 1 })
    createAngularPlugin({ name: 'Test', render: unknownType })[0]({ other: 1 })
  })

  it('should infer the inputs of a generic component', () => {
    class GenericComponent<T> {
      value = input.required<T>()
      size = input(1)
    }

    const [Plugin] = createAngularPlugin({
      name: 'Test',
      render: GenericComponent,
    })

    Plugin({ value: 'x' })
    Plugin({ value: 1, size: 2 })
    // @ts-expect-error - 'size' must be a number
    Plugin({ size: 'x' })
  })

  it('should type the parameters of a functional component', () => {
    createAngularPlugin({
      name: 'Test',
      render: () => (inputs, hostElement) => {
        expectTypeOf(inputs).toEqualTypeOf<() => DevtoolsPluginProps>()
        expectTypeOf(hostElement).toEqualTypeOf<HTMLElement>()
        return () => {}
      },
    })
    createAngularPlugin({
      name: 'Test',
      render: () =>
        Promise.resolve((inputs, hostElement) => {
          expectTypeOf(inputs).toEqualTypeOf<() => DevtoolsPluginProps>()
          expectTypeOf(hostElement).toEqualTypeOf<HTMLElement>()
          return () => {}
        }),
    })
  })

  it('should reject a null render', () => {
    createAngularPlugin({
      name: 'Test',
      // @ts-expect-error - a plugin must be created with a render
      render: null,
    })
  })

  it('should type the no-op plugin the same as the plugin', () => {
    const [Plugin, NoOpPlugin] = createAngularPlugin<DevtoolsPluginProps>({
      name: 'Test',
      render: () => null,
    })

    expectTypeOf(NoOpPlugin).toEqualTypeOf<typeof Plugin>()
  })

  it('should accept a component loaded with then', () => {
    const [Plugin] = createAngularPlugin({
      name: 'Test',
      render: () => loadModule().then((m) => m.TestComponent),
    })

    expectTypeOf(Plugin)
      .parameter(0)
      .toEqualTypeOf<PluginInputs<OptionalPluginProps> | undefined>()
  })

  it('should accept a component loaded with an async function', () => {
    const [Plugin] = createAngularPlugin({
      name: 'Test',
      render: async () => (await loadModule()).TestComponent,
    })

    expectTypeOf(Plugin)
      .parameter(0)
      .toEqualTypeOf<PluginInputs<OptionalPluginProps> | undefined>()
  })

  it('should accept a loaded module with a component as its default export', () => {
    const [Plugin] = createAngularPlugin({
      name: 'Test',
      render: () => loadModule(),
    })

    expectTypeOf(Plugin)
      .parameter(0)
      .toEqualTypeOf<PluginInputs<OptionalPluginProps> | undefined>()
  })

  it('should accept a loaded component with the given props', () => {
    createAngularPlugin<CustomProps>({
      name: 'Test',
      render: () => loadModule().then((m) => m.TestComponent),
    })
    createAngularPlugin<CustomProps>({
      name: 'Test',
      render: (): Promise<Type<unknown>> =>
        loadModule().then((m) => m.TestComponent),
    })
  })

  it('should infer the plugin inputs from a panel', () => {
    const [Panel] = createAngularPanel<CustomProps, CoreClass>(CoreClass)
    const [Plugin] = createAngularPlugin({ name: 'Test', render: Panel })
    const [LazyPlugin] = createAngularPlugin({
      name: 'Test',
      render: () => Promise.resolve({ Panel }).then((m) => m.Panel()),
    })

    expectTypeOf(Plugin)
      .parameter(0)
      .toEqualTypeOf<PluginInputs<CustomInputs>>()
    expectTypeOf(LazyPlugin).toEqualTypeOf<typeof Plugin>()
  })

  it('should accept a loaded render in a generic function', () => {
    function createPlugin<T extends DevtoolsPluginProps>(
      render: () => Promise<TanStackDevtoolsAngularPluginRenderFn<T>>,
    ) {
      return createAngularPlugin({ name: 'Test', render })
    }

    expectTypeOf(createPlugin<CustomProps>)
      .returns.toHaveProperty(0)
      .parameter(0)
      .toEqualTypeOf<PluginInputs<CustomInputs>>()
  })

  it('should reject a loaded value that is not a component', () => {
    createAngularPlugin({
      name: 'Test',
      // @ts-expect-error - a loaded value must be a component, or a module with one as its default export
      render: () => loadModule().then(() => 'component'),
    })
    createAngularPlugin({
      name: 'Test',
      // @ts-expect-error - a module must have the component as its default export
      render: () => Promise.resolve({ TestComponent }),
    })
  })
})
