import { assertType, describe, expectTypeOf, it } from 'vitest'
import { TanStackDevtoolsCore } from '../src'
import type {
  TanStackDevtoolsPlugin,
  TanStackDevtoolsPluginProps,
  TanStackDevtoolsTheme,
} from '../src'

describe('TanStackDevtoolsPlugin', () => {
  it('should pass the panel element and plugin props to render', () => {
    assertType<TanStackDevtoolsPlugin>({
      name: 'Test',
      render: (el, props) => {
        expectTypeOf(el).toEqualTypeOf<HTMLDivElement>()
        expectTypeOf(props).toEqualTypeOf<TanStackDevtoolsPluginProps>()
      },
    })
  })

  it('should pass the title element and plugin props to a name render function', () => {
    assertType<TanStackDevtoolsPlugin>({
      name: (el, props) => {
        expectTypeOf(el).toEqualTypeOf<HTMLHeadingElement>()
        expectTypeOf(props.theme).toEqualTypeOf<TanStackDevtoolsTheme>()
      },
      render: () => {},
    })
  })

  it('should pass an optional visible flag to render', () => {
    assertType<TanStackDevtoolsPlugin>({
      name: 'Test',
      render: (_el, props) => {
        expectTypeOf(props.visible).toEqualTypeOf<boolean | undefined>()
      },
    })
    // Props built without it, as by a caller that does not know, still fit.
    assertType<TanStackDevtoolsPluginProps>({
      theme: 'dark',
      devtoolsOpen: true,
    })
  })

  it('should require a render', () => {
    // @ts-expect-error the render is required
    assertType<TanStackDevtoolsPlugin>({ name: 'Test' })
  })
})

describe('TanStackDevtoolsCore', () => {
  it('should accept plugins and a partial config', () => {
    const core = new TanStackDevtoolsCore({
      plugins: [{ name: 'Test', render: () => {} }],
      config: { defaultOpen: true },
    })

    core.setConfig({ config: { hideUntilHover: true } })
  })

  it('should reject unknown config options', () => {
    assertType(
      new TanStackDevtoolsCore({
        // @ts-expect-error the option does not exist
        config: { unknownOption: true },
      }),
    )
  })
})
