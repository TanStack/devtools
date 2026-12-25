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

const PanelComponent: Component<CustomProps> = () => ({})

describe('createSveltePanel', () => {
  it('should type the panel props with the props the core class mounts', () => {
    const [Panel, NoOpPanel] = createSveltePanel<CustomProps, CoreClass>(
      CoreClass,
    )

    expectTypeOf(Panel).toEqualTypeOf<Component<CustomProps>>()
    expectTypeOf(NoOpPanel).toEqualTypeOf<Component<CustomProps>>()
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

    expectTypeOf(Plugin).parameter(0).toEqualTypeOf<CustomProps | undefined>()
    expectTypeOf(Plugin())
      .toHaveProperty('component')
      .toEqualTypeOf<Component<CustomProps>>()
  })

  it('should type the no-op plugin the same as the plugin', () => {
    const [Plugin, NoOpPlugin] = createSveltePlugin({
      name: 'Test',
      Component: PanelComponent,
    })

    expectTypeOf(NoOpPlugin).toEqualTypeOf<typeof Plugin>()
  })
})
