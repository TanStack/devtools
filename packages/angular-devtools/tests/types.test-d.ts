import { assertType, describe, expectTypeOf, it } from 'vitest'
import type {
  TanStackDevtoolsAngularFunctionalComponent,
  TanStackDevtoolsAngularPlugin,
} from '../src'
import type { TanStackDevtoolsAngularPluginInputProps } from '../src/types'

class PanelComponent {}

interface PanelInputs extends TanStackDevtoolsAngularPluginInputProps {
  extra: string
}

describe('TanStackDevtoolsAngularPlugin', () => {
  it('should accept a component, a lazy component, a functional component or null as render', () => {
    assertType<Array<TanStackDevtoolsAngularPlugin>>([
      { name: 'Component', render: PanelComponent },
      {
        name: 'Lazy',
        render: () => Promise.resolve({ default: PanelComponent }),
      },
      {
        name: 'Functional',
        render: () => (inputs, hostElement) => {
          expectTypeOf(inputs).toEqualTypeOf<
            () => TanStackDevtoolsAngularPluginInputProps
          >()
          expectTypeOf(hostElement).toEqualTypeOf<HTMLElement>()

          return () => {}
        },
      },
      { name: 'Disabled', render: null },
      {
        name: PanelComponent,
        render: PanelComponent,
        inputs: () => ({ extra: 'value' }),
      },
    ])
  })

  it('should require a render', () => {
    // @ts-expect-error the render is required
    assertType<TanStackDevtoolsAngularPlugin>({ name: 'Panel' })
  })
})

describe('TanStackDevtoolsAngularFunctionalComponent', () => {
  it('should type the inputs with the given props', () => {
    const component: TanStackDevtoolsAngularFunctionalComponent<PanelInputs> = (
      inputs,
    ) => {
      expectTypeOf(inputs()).toEqualTypeOf<PanelInputs>()

      return () => {}
    }

    expectTypeOf(component).returns.toEqualTypeOf<() => void>()
  })
})
