import { TanStackDevtoolsCore } from '@tanstack/devtools'
import { createRoot, createSignal, flush, onCleanup } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import SolidDevtoolsCore from '../src/core'
import type {
  TanStackDevtoolsConfig,
  TanStackDevtoolsPlugin,
} from '@tanstack/devtools'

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

  it('should dispose the title and call the plugin `destroyTitle` when the heading is removed', () => {
    const cleanup = vi.fn<() => void>()
    const destroyTitle = vi.fn<(heading: HTMLHeadingElement) => void>()
    const dispose = createRoot((dispose) => {
      SolidDevtoolsCore({
        plugins: [
          {
            id: 'probe',
            name: () => {
              onCleanup(cleanup)
              const span = document.createElement('span')
              span.textContent = 'Probe'
              return span
            },
            render: () => null,
            destroyTitle,
          },
        ],
      })
      return dispose
    })
    flush()

    const coreSetConfig = vi.mocked(TanStackDevtoolsCore.prototype.setConfig)
    const plugin = coreSetConfig.mock.lastCall![0]
      .plugins![0] as TanStackDevtoolsPlugin
    const heading = document.createElement('h3')
    ;(plugin.name as Exclude<TanStackDevtoolsPlugin['name'], string>)(heading, {
      theme: 'dark',
      devtoolsOpen: false,
    })
    flush()

    expect(heading.textContent).toBe('Probe')

    plugin.destroyTitle!(heading)

    expect(cleanup).toHaveBeenCalledTimes(1)
    expect(heading.textContent).toBe('')
    expect(destroyTitle).toHaveBeenCalledExactlyOnceWith(heading)

    dispose()

    expect(cleanup).toHaveBeenCalledTimes(1)
  })

  it('should call the plugin `destroyTitle` even if disposing the title throws', () => {
    const error = new Error('cleanup failed')
    const destroyTitle = vi.fn<(heading: HTMLHeadingElement) => void>()
    const dispose = createRoot((dispose) => {
      SolidDevtoolsCore({
        plugins: [
          {
            id: 'probe',
            name: () => {
              onCleanup(() => {
                throw error
              })
              return document.createElement('span')
            },
            render: () => null,
            destroyTitle,
          },
        ],
      })
      return dispose
    })
    flush()

    const coreSetConfig = vi.mocked(TanStackDevtoolsCore.prototype.setConfig)
    const plugin = coreSetConfig.mock.lastCall![0]
      .plugins![0] as TanStackDevtoolsPlugin
    const heading = document.createElement('h3')
    ;(plugin.name as Exclude<TanStackDevtoolsPlugin['name'], string>)(heading, {
      theme: 'dark',
      devtoolsOpen: false,
    })
    flush()

    expect(() => plugin.destroyTitle!(heading)).toThrow(error)
    expect(destroyTitle).toHaveBeenCalledExactlyOnceWith(heading)

    dispose()
  })
})
