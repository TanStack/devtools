import { TanStackDevtoolsCore } from '@tanstack/devtools'
import { createRoot, createSignal, flush } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import SolidDevtoolsCore from '../src/core'
import type { TanStackDevtoolsConfig } from '@tanstack/devtools'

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

  it('should pass removed `customTrigger` and `openSourceUrl` to `setConfig` as `undefined`', () => {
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
    flush()

    setConfig({})
    flush()

    const coreSetConfig = vi.mocked(TanStackDevtoolsCore.prototype.setConfig)
    const lastConfig = coreSetConfig.mock.lastCall![0].config!

    expect(Object.hasOwn(lastConfig, 'customTrigger')).toBe(true)
    expect(lastConfig.customTrigger).toBeUndefined()
    expect(Object.hasOwn(lastConfig, 'openSourceUrl')).toBe(true)
    expect(lastConfig.openSourceUrl).toBeUndefined()

    dispose()
  })
})
