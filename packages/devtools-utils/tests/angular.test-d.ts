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

type PluginInputs<T extends DevtoolsPluginProps> = T | (() => T) | undefined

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
      .toEqualTypeOf<
        | (DevtoolsPluginProps & { extra: string })
        | (() => DevtoolsPluginProps & { extra: string })
        | undefined
      >()
    expectTypeOf(Plugin())
      .toHaveProperty('render')
      .toEqualTypeOf<
        TanStackDevtoolsAngularPluginRender<
          DevtoolsPluginProps & { extra: string }
        >
      >()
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
      .toEqualTypeOf<PluginInputs<DevtoolsPluginProps>>()
  })

  it('should accept a component loaded with an async function', () => {
    const [Plugin] = createAngularPlugin({
      name: 'Test',
      render: async () => (await loadModule()).TestComponent,
    })

    expectTypeOf(Plugin)
      .parameter(0)
      .toEqualTypeOf<PluginInputs<DevtoolsPluginProps>>()
  })

  it('should accept a loaded module with a component as its default export', () => {
    const [Plugin] = createAngularPlugin({
      name: 'Test',
      render: () => loadModule(),
    })

    expectTypeOf(Plugin)
      .parameter(0)
      .toEqualTypeOf<PluginInputs<DevtoolsPluginProps>>()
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

    expectTypeOf(Plugin).parameter(0).toEqualTypeOf<PluginInputs<CustomProps>>()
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
      .toEqualTypeOf<PluginInputs<CustomProps>>()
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
