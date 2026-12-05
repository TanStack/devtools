import React from 'react'
import { assertType, describe, expectTypeOf, it } from 'vitest'
import { TanStackDevtools } from '../src'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'
import type { TanStackDevtoolsReactPlugin } from '../src'

describe('TanStackDevtools', () => {
  it('should accept plugins typed as TanStackDevtoolsReactPlugin', () => {
    expectTypeOf(TanStackDevtools)
      .parameter(0)
      .toHaveProperty('plugins')
      .toEqualTypeOf<Array<TanStackDevtoolsReactPlugin> | undefined>()
  })
})

describe('TanStackDevtoolsReactPlugin', () => {
  it('should accept an element or a render function', () => {
    assertType<Array<TanStackDevtoolsReactPlugin>>([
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
    assertType<TanStackDevtoolsReactPlugin>({ name: 'Test' })
  })
})
