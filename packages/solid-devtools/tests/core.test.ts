import { TanStackDevtoolsCore } from '@tanstack/devtools'
import * as Solid from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import SolidDevtoolsCore from '../src/core'
import type { TanStackDevtoolsConfig } from '@tanstack/devtools'

const { createRoot, createSignal } = Solid

// Solid 2 runs effects on a later flush; Solid 1 runs them right away.
async function settle() {
  ;(Solid as { flush?: () => void }).flush?.()
  await Promise.resolve()
}

describe('SolidDevtoolsCore', () => {
  beforeEach(() => {
    vi.spyOn(TanStackDevtoolsCore.prototype, 'setConfig').mockImplementation(
      () => {},
    )
    vi.spyOn(TanStackDevtoolsCore.prototype, 'mount').mockImplementation(
      () => {},
    )
    vi.spyOn(TanStackDevtoolsCore.prototype, 'unmount').mockImplementation(
      () => {},
    )
  })

  afterEach(() => {
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  it('should pass removed `customTrigger` and `openSourceUrl` to `setConfig` as `undefined`', async () => {
    const [config, setConfig] = createSignal<Partial<TanStackDevtoolsConfig>>({
      customTrigger: () => {},
      openSourceUrl: (source) => source,
    })
    const dispose = createRoot((dispose) => {
      SolidDevtoolsCore({
        get config() {
          return config()
        },
      })
      return dispose
    })
    await settle()

    setConfig({})
    await settle()

    const coreSetConfig = vi.mocked(TanStackDevtoolsCore.prototype.setConfig)
    const lastConfig = coreSetConfig.mock.lastCall![0].config!

    expect(Object.hasOwn(lastConfig, 'customTrigger')).toBe(true)
    expect(lastConfig.customTrigger).toBeUndefined()
    expect(Object.hasOwn(lastConfig, 'openSourceUrl')).toBe(true)
    expect(lastConfig.openSourceUrl).toBeUndefined()

    dispose()
  })
})
