import { assertType, describe, expectTypeOf, it } from 'vitest'
import { TanStackDevtools } from '../src'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'
import type { TanStackDevtoolsSolidPlugin } from '../src'

describe('TanStackDevtools', () => {
  it('should accept plugins typed as TanStackDevtoolsSolidPlugin', () => {
    expectTypeOf(TanStackDevtools)
      .parameter(0)
      .toHaveProperty('plugins')
      .toEqualTypeOf<Array<TanStackDevtoolsSolidPlugin> | undefined>()
  })
})

describe('TanStackDevtoolsSolidPlugin', () => {
  it('should accept an element or a render function', () => {
    assertType<Array<TanStackDevtoolsSolidPlugin>>([
      { name: 'Element', render: 'Panel' },
      {
        name: 'Function',
        render: (el, props) => {
          expectTypeOf(el).toEqualTypeOf<HTMLDivElement | HTMLHeadingElement>()
          expectTypeOf(props).toEqualTypeOf<TanStackDevtoolsPluginProps>()

          return 'Panel'
        },
      },
    ])
  })

  it('should require a render', () => {
    // @ts-expect-error the render is required
    assertType<TanStackDevtoolsSolidPlugin>({ name: 'Test' })
  })
})
