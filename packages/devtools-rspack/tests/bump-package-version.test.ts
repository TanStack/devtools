// @vitest-environment node

import {
  installPackage,
  setDevtoolsFileId,
} from '@tanstack/devtools-bundler-core'
import { devtoolsEventClient } from '@tanstack/devtools-client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TanStackDevtoolsRspackPlugin } from '../src/plugin'

// The event client does nothing outside development, and checks that on import.
vi.hoisted(() => {
  vi.stubEnv('NODE_ENV', 'development')
  // The plugin does not listen in CI.
  vi.stubEnv('CI', '')
})

vi.mock(import('@tanstack/devtools-bundler-core'), async (importOriginal) => ({
  ...(await importOriginal()),
  emitOutdatedDeps: () => Promise.resolve(null),
  installPackage: vi.fn<typeof installPackage>(),
}))

describe('bump-package-version', () => {
  beforeEach(() => {
    globalThis.__TANSTACK_EVENT_TARGET__ = new EventTarget()
    vi.mocked(installPackage).mockResolvedValue({ success: true })
    vi.spyOn(devtoolsEventClient, 'emit')
  })

  afterEach(() => {
    setDevtoolsFileId(null)
    globalThis.__TANSTACK_EVENT_TARGET__ = null
    vi.restoreAllMocks()
  })

  it('should report success when the plugin has no import to add', async () => {
    // The plugin listens once the compiler watches.
    let startWatching: (() => Promise<void>) | undefined
    new TanStackDevtoolsRspackPlugin().apply({
      options: { mode: 'development' },
      webpack: {
        EntryPlugin: class {
          apply() {}
        },
      },
      hooks: {
        beforeCompile: { tap: () => {}, tapPromise: () => {} },
        watchRun: {
          tapPromise: (_: string, callback: () => Promise<void>) => {
            startWatching = callback
          },
        },
        done: { tap: () => {} },
      },
    })
    await startWatching?.()
    setDevtoolsFileId('/app/src/main.tsx')

    globalThis.__TANSTACK_EVENT_TARGET__?.dispatchEvent(
      new CustomEvent('tanstack-devtools-core:bump-package-version', {
        detail: {
          payload: {
            packageName: '@tanstack/react-router',
            devtoolsPackage: '@tanstack/react-router-devtools',
            pluginName: 'TanStack Router Devtools',
            minVersion: '1.0.0',
          },
        },
      }),
    )

    await vi.waitFor(() =>
      expect(devtoolsEventClient.emit).toHaveBeenCalledWith(
        'devtools-installed',
        { packageName: '@tanstack/react-router-devtools', success: true },
      ),
    )
    expect(installPackage).toHaveBeenCalledWith('@tanstack/react-router@^1.0.0')
    expect(devtoolsEventClient.emit).not.toHaveBeenCalledWith(
      'plugin-added',
      expect.anything(),
    )
  })
})
