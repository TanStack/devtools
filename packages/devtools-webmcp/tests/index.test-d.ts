import { describe, expectTypeOf, it } from 'vitest'
import { registerDevtoolsTools } from '../src'
import type { DevtoolsTool } from '../src'
import type { registerDevtoolsTools as registerDevtoolsToolsProduction } from '../src/production'

describe('registerDevtoolsTools', () => {
  it('should expose the same type from the root and production entries', () => {
    expectTypeOf(registerDevtoolsTools).toEqualTypeOf<
      typeof registerDevtoolsToolsProduction
    >()
  })

  it('should return a cleanup function', () => {
    const stop = registerDevtoolsTools({ pluginId: 'test', tools: [] })

    expectTypeOf(stop).toEqualTypeOf<() => void>()
  })

  it('should accept tools with typed input', () => {
    const tool: DevtoolsTool<{ id: string }> = {
      name: 'get-item',
      description: 'Get an item by id',
      execute: (input, { signal }) => {
        expectTypeOf(input).toEqualTypeOf<{ id: string }>()
        expectTypeOf(signal).toEqualTypeOf<AbortSignal>()
      },
    }

    registerDevtoolsTools({ pluginId: 'test', tools: [tool] })
  })

  it('should require a plugin id', () => {
    // @ts-expect-error the plugin id is required
    registerDevtoolsTools({ tools: [] })
  })
})
