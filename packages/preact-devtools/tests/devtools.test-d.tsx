import { assertType, describe, expectTypeOf, it } from 'vitest'
import { TanStackDevtools } from '../src'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'
import type { TanStackDevtoolsPreactPlugin } from '../src'

describe('TanStackDevtools', () => {
  it('should accept plugins typed as TanStackDevtoolsPreactPlugin', () => {
    expectTypeOf(TanStackDevtools)
      .parameter(0)
      .toHaveProperty('plugins')
      .toEqualTypeOf<Array<TanStackDevtoolsPreactPlugin> | undefined>()
  })
})

describe('TanStackDevtoolsPreactPlugin', () => {
  it('should accept an element or a render function', () => {
    assertType<Array<TanStackDevtoolsPreactPlugin>>([
      { name: 'Element', render: <div /> },
      {
        name: 'Function',
        render: (el, props) => {
          expectTypeOf(el).toEqualTypeOf<HTMLElement>()
          expectTypeOf(props).toEqualTypeOf<TanStackDevtoolsPluginProps>()

          return <div />
        },
      },
      { name: <span>Element name</span>, render: <div /> },
    ])
  })

  it('should require a render', () => {
    // @ts-expect-error the render is required
    assertType<TanStackDevtoolsPreactPlugin>({ name: 'Test' })
  })
})
