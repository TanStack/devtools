import { describe, expectTypeOf, it } from 'vitest'
import { createAngularPanel, createAngularPlugin } from '../src/angular'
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
})
