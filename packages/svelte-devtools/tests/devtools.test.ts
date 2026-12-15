import { beforeEach, describe, expect, it, vi } from 'vitest'
import { TanStackDevtoolsSvelteAdapter } from '../src/devtools'
import LifecyclePanel from './LifecyclePanel.svelte'
import type {
  TanStackDevtoolsInit,
  TanStackDevtoolsPlugin,
} from '@tanstack/devtools'

const { capturePlugins, captureSetConfig } = vi.hoisted(() => ({
  capturePlugins: vi.fn<(plugins: Array<TanStackDevtoolsPlugin>) => void>(),
  captureSetConfig: vi.fn<(init: TanStackDevtoolsInit) => void>(),
}))

// oxlint-disable-next-line vitest/prefer-import-in-mock -- the mocked core class has '#private' fields, so it is replaced with a plain constructor instead of a typed partial module
vi.mock('@tanstack/devtools', () => ({
  TanStackDevtoolsCore: class {
    constructor(init: { plugins: Array<TanStackDevtoolsPlugin> }) {
      capturePlugins(init.plugins)
    }

    mount() {}
    setConfig(init: TanStackDevtoolsInit) {
      captureSetConfig(init)
    }
    unmount() {}
  },
}))

describe('TanStackDevtoolsSvelteAdapter', () => {
  beforeEach(() => {
    capturePlugins.mockReset()
    captureSetConfig.mockReset()
  })

  it('updates panel props without replacing the mounted component', () => {
    const recordDestroy = vi.fn<() => void>()
    const recordMount = vi.fn<() => void>()
    const recordUpdate = vi.fn<(devtoolsOpen: boolean) => void>()
    const adapter = new TanStackDevtoolsSvelteAdapter()
    adapter.mount(document.createElement('div'), {
      plugins: [
        {
          id: 'test',
          name: 'Test',
          component: LifecyclePanel,
          props: { recordDestroy, recordMount, recordUpdate },
        },
      ],
    })

    const plugins = capturePlugins.mock.calls[0]![0]
    const container = document.createElement('div')
    for (const devtoolsOpen of [true, false, true, false, true]) {
      plugins[0]!.render(container, { theme: 'dark', devtoolsOpen })
    }

    expect(container.children).toHaveLength(1)
    expect(
      container.firstElementChild?.getAttribute('data-devtools-open'),
    ).toBe('true')
    expect(recordMount).toHaveBeenCalledTimes(1)
    expect(recordDestroy).not.toHaveBeenCalled()
    expect(recordUpdate.mock.calls.map(([open]) => open)).toStrictEqual([
      true,
      false,
      true,
      false,
      true,
    ])

    plugins[0]!.destroy?.('test')

    expect(container.children).toHaveLength(0)
    expect(recordDestroy).toHaveBeenCalledTimes(1)

    adapter.destroy()
    expect(recordDestroy).toHaveBeenCalledTimes(1)
  })

  it('passes removed `customTrigger` and `openSourceUrl` to `setConfig` as `undefined`', () => {
    const adapter = new TanStackDevtoolsSvelteAdapter()
    adapter.mount(document.createElement('div'), {
      config: {
        customTrigger: () => {},
        openSourceUrl: (source) => source,
      },
    })

    adapter.update({ config: {} })

    const config = captureSetConfig.mock.lastCall![0].config!
    expect(Object.hasOwn(config, 'customTrigger')).toBe(true)
    expect(config.customTrigger).toBeUndefined()
    expect(Object.hasOwn(config, 'openSourceUrl')).toBe(true)
    expect(config.openSourceUrl).toBeUndefined()

    adapter.destroy()
  })
})
