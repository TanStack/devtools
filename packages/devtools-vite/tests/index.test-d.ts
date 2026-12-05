import { describe, expectTypeOf, it } from 'vitest'
import { defineDevtoolsConfig, devtools } from '../src'
import type { Plugin } from 'vite'
import type { TanStackDevtoolsViteConfig } from '../src'

describe('defineDevtoolsConfig', () => {
  it('should return the config type', () => {
    const config = defineDevtoolsConfig({
      consolePiping: { levels: ['log', 'error'] },
    })

    expectTypeOf(config).toEqualTypeOf<TanStackDevtoolsViteConfig>()
  })

  it('should reject unknown options', () => {
    // @ts-expect-error the option does not exist
    defineDevtoolsConfig({ unknownOption: true })
  })

  it('should reject unknown console levels', () => {
    // @ts-expect-error the console level does not exist
    defineDevtoolsConfig({ consolePiping: { levels: ['trace'] } })
  })

  it('should require enabled for enhanced logs', () => {
    // @ts-expect-error enabled is required
    defineDevtoolsConfig({ enhancedLogs: {} })
  })
})

describe('devtools', () => {
  it('should take an optional config and return vite plugins', () => {
    expectTypeOf(devtools)
      .parameter(0)
      .toEqualTypeOf<TanStackDevtoolsViteConfig | undefined>()
    expectTypeOf(devtools).returns.toEqualTypeOf<Array<Plugin>>()
  })
})
