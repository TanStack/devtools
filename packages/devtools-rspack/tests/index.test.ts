import { describe, expect, it } from 'vitest'
import { defineDevtoolsConfig, devtools } from '../src/index'

describe('devtools-rspack entry', () => {
  it('devtools() returns a plugin with an apply method', () => {
    const plugin = devtools({ logging: false })
    expect((plugin as any).apply).toBeTypeOf('function')
  })

  it('defineDevtoolsConfig is identity', () => {
    const cfg = { logging: false }
    expect(defineDevtoolsConfig(cfg)).toBe(cfg)
  })
})
