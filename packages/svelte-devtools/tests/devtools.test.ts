import { beforeEach, describe, expect, it, vi } from 'vitest'
import { TanStackDevtoolsSvelteAdapter } from '../src/devtools'
import LifecyclePanel from './LifecyclePanel.svelte'
import type {
  TanStackDevtoolsInit,
  TanStackDevtoolsPlugin,
} from '@tanstack/devtools'

const { capturePlugins, captureSetConfig } = vi.hoisted(() => ({
  capturePlugins: vi.fn(),
  captureSetConfig: vi.fn<(init: TanStackDevtoolsInit) => void>(),
}))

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
    const recordDestroy = vi.fn()
    const recordMount = vi.fn()
    const recordUpdate = vi.fn()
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

    const plugins = capturePlugins.mock
      .calls[0]![0] as Array<TanStackDevtoolsPlugin>
    const container = document.createElement('div')
    for (const devtoolsOpen of [true, false, true, false, true]) {
      plugins[0]!.render(container, { theme: 'dark', devtoolsOpen })
    }

    expect(container.children).toHaveLength(1)
    expect(
      container.firstElementChild?.getAttribute('data-devtools-open'),
    ).toBe('true')
    expect(recordMount).toHaveBeenCalledOnce()
    expect(recordDestroy).not.toHaveBeenCalled()
    expect(recordUpdate.mock.calls.map(([open]) => open)).toEqual([
      true,
      false,
      true,
      false,
      true,
    ])

    plugins[0]!.destroy?.('test')

    expect(container.children).toHaveLength(0)
    expect(recordDestroy).toHaveBeenCalledOnce()

    adapter.destroy()
    expect(recordDestroy).toHaveBeenCalledOnce()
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
