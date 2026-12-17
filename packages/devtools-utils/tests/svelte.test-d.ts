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
