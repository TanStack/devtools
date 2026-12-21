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
})
