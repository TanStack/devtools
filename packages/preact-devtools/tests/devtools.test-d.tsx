import { Fragment } from 'preact'
import { assertType, describe, expectTypeOf, it } from 'vitest'
import { TanStackDevtools } from '../src'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'
import type {
  TanStackDevtoolsPreactInit,
  TanStackDevtoolsPreactPlugin,
} from '../src'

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

  it('should accept every value that Preact can render', () => {
    const values = [
      null,
      undefined,
      false,
      'text',
      1,
      ['text', null, <i key="i" />],
      <Fragment key="fragment">fragment</Fragment>,
    ]

    for (const value of values) {
      assertType<Array<TanStackDevtoolsPreactPlugin>>([
        { name: 'Value', render: value },
        { name: 'Function', render: () => value },
        { name: value, render: null },
        { name: () => value, render: null },
      ])
    }
  })

  it('should accept a readonly array', () => {
    const values: ReadonlyArray<string> = ['text']

    assertType<TanStackDevtoolsPreactPlugin>({ name: values, render: values })
    assertType<TanStackDevtoolsPreactPlugin>({
      name: () => values,
      render: () => values,
    })
    assertType<TanStackDevtoolsPreactInit>({
      config: { customTrigger: values },
    })
  })

  it('should reject values that Preact cannot render', () => {
    const Panel = (_props: { label: string }) => <div />

    assertType<Array<TanStackDevtoolsPreactPlugin>>([
      // @ts-expect-error an object cannot be rendered
      { name: 'Object', render: { a: 1 } },
      // @ts-expect-error an object cannot be rendered
      { name: { a: 1 }, render: null },
      // @ts-expect-error the function must return a value that can be rendered
      { name: 'Function', render: () => ({ a: 1 }) },
      // @ts-expect-error a component is not an element
      { name: 'Component', render: Panel },
      // @ts-expect-error a component is not an element
      { name: 'Function', render: () => Panel },
    ])
  })

  it('should reject a promise', () => {
    const promise = Promise.resolve(<div />)

    assertType<Array<TanStackDevtoolsPreactPlugin>>([
      // @ts-expect-error a promise is not supported
      { name: 'Promise', render: promise },
      // @ts-expect-error a promise is not supported
      { name: 'Function', render: () => promise },
    ])
  })

  it('should require a render', () => {
    // @ts-expect-error the render is required
    assertType<TanStackDevtoolsPreactPlugin>({ name: 'Test' })
  })
})

describe('customTrigger', () => {
  it('should accept every value that Preact can render', () => {
    const condition = true as boolean

    assertType<Array<TanStackDevtoolsPreactInit>>([
      { config: { customTrigger: condition && <b /> } },
      { config: { customTrigger: null } },
      { config: { customTrigger: 'text' } },
      { config: { customTrigger: () => null } },
      { config: { customTrigger: () => 'text' } },
    ])
  })

  it('should reject values that Preact cannot render', () => {
    assertType<Array<TanStackDevtoolsPreactInit>>([
      // @ts-expect-error an object cannot be rendered
      { config: { customTrigger: { a: 1 } } },
      // @ts-expect-error a promise is not supported
      { config: { customTrigger: () => Promise.resolve(<b />) } },
    ])
  })
})
