import { describe, expectTypeOf, it } from 'vitest'
import { createAngularPanel, createAngularPlugin } from '../src/angular'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'
import type { DevtoolsPanelProps, DevtoolsPluginProps } from '../src/angular'

interface CustomProps extends DevtoolsPanelProps {
  extra: string
}

class CoreClass {
  constructor(_props: TanStackDevtoolsPluginProps) {}
  mount<T extends HTMLElement>(_el: T, _props: TanStackDevtoolsPluginProps) {}
  unmount() {}
}

describe('createAngularPanel', () => {
  it('should type the panel inputs with the given component props', () => {
    const [Panel, NoOpPanel] = createAngularPanel<CustomProps, CoreClass>(
      CoreClass,
    )

    expectTypeOf(Panel()).toEqualTypeOf<
      (inputs: () => CustomProps, host: HTMLElement) => () => void
    >()
    expectTypeOf(NoOpPanel()).toBeNull()
  })

  it('should accept a lazily imported core class', () => {
    createAngularPanel<CustomProps, CoreClass>(() => Promise.resolve(CoreClass))
  })
})

describe('createAngularPlugin', () => {
  it('should type the plugin inputs with the given props', () => {
    const [Plugin, NoOpPlugin] = createAngularPlugin<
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
    expectTypeOf(NoOpPlugin()).toHaveProperty('render').toBeNull()
  })
})
