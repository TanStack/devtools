import { describe, expectTypeOf, it } from 'vitest'
import { defineDevtoolsConfig, devtools } from '../src'
import type { TanStackDevtoolsRspackConfig } from '../src'
import type { TanStackDevtoolsRspackPlugin } from '../src/plugin'

describe('defineDevtoolsConfig', () => {
  it('should return the config type', () => {
    const config = defineDevtoolsConfig({
      consolePiping: { levels: ['log', 'error'] },
    })

    expectTypeOf(config).toEqualTypeOf<TanStackDevtoolsRspackConfig>()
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
  it('should take an optional config and return the rspack plugin', () => {
    expectTypeOf(devtools)
      .parameter(0)
      .toEqualTypeOf<TanStackDevtoolsRspackConfig | undefined>()
    expectTypeOf(devtools).returns.toEqualTypeOf<TanStackDevtoolsRspackPlugin>()
  })
})
