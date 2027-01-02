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

const loadModule = () =>
  Promise.resolve({ TestComponent, default: TestComponent })

interface OptionalPluginProps extends Partial<TanStackDevtoolsPluginProps> {
  [key: string]: any
}

interface CustomInputs extends OptionalPluginProps {
  extra: string
}

type PluginInputs<T> = T | (() => T)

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
