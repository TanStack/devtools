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
})
