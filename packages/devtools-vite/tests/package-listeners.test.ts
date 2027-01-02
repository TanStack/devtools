// @vitest-environment node

import { getEventListeners } from 'node:events'
import { installPackage } from '@tanstack/devtools-bundler-core'
import { createServer } from 'vite'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { devtools } from '../src/plugin'
import type { Plugin, ViteDevServer } from 'vite'

// The event client does nothing outside development, and checks that on import.
vi.hoisted(() => {
  vi.stubEnv('NODE_ENV', 'development')
  // The plugin does not listen in CI.
  vi.stubEnv('CI', '')
})

// Both run the package manager.
vi.mock(import('@tanstack/devtools-bundler-core'), async (importOriginal) => ({
  ...(await importOriginal()),
  emitOutdatedDeps: () => Promise.resolve(null),
  installPackage: vi.fn<typeof installPackage>(() =>
    Promise.resolve({ success: false }),
  ),
}))

const EVENTS = [
  'install-devtools',
  'add-plugin-to-devtools',
  'bump-package-version',
  'mounted',
].map((suffix) => `tanstack-devtools-core:${suffix}`)

const countListeners = () =>
  EVENTS.map(
    (event) =>
      getEventListeners(globalThis.__TANSTACK_EVENT_TARGET__!, event).length,
  )

describe('package management listeners', () => {
  let server: ViteDevServer | undefined

  const start = async (
    middlewareMode: boolean,
    otherPlugins: Array<Plugin> = [],
  ) => {
    server = await createServer({
      configFile: false,
      logLevel: 'silent',
      optimizeDeps: { noDiscovery: true },
      plugins: [
        devtools({ eventBusConfig: { enabled: false } }),
        ...otherPlugins,
      ],
      server: { middlewareMode, port: 0, ws: false, watch: null },
    })
    if (!middlewareMode) {
      await server.listen()
    }
    return server
  }

  const requestInstall = () => {
    globalThis.__TANSTACK_EVENT_TARGET__?.dispatchEvent(
      new CustomEvent('tanstack-devtools-core:install-devtools', {
        detail: { payload: { packageName: 'some-package' } },
      }),
    )
  }

  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(() => {})

    globalThis.__TANSTACK_EVENT_TARGET__ = new EventTarget()
  })

  afterEach(async () => {
    await server?.close()
    server = undefined
    globalThis.__TANSTACK_EVENT_TARGET__ = null
    vi.mocked(installPackage).mockClear()
    vi.restoreAllMocks()
  })

  describe.each([
    ['with an HTTP server', false],
    ['in middleware mode', true],
  ])('%s', (_, middlewareMode) => {
    it('should keep one listener per event when the server restarts', async () => {
      const devServer = await start(middlewareMode)
      expect(countListeners()).toStrictEqual([1, 1, 1, 1])

      for (let i = 0; i < 3; i++) {
        await devServer.restart()
      }

      expect(countListeners()).toStrictEqual([1, 1, 1, 1])
      requestInstall()
      expect(installPackage).toHaveBeenCalledTimes(1)
    })

    it('should remove the listeners when the server closes', async () => {
      const devServer = await start(middlewareMode)

      await devServer.close()

      expect(countListeners()).toStrictEqual([0, 0, 0, 0])
      requestInstall()
      expect(installPackage).not.toHaveBeenCalled()
    })
  })

  it('should remove each listener only once when the HTTP server closes', async () => {
    const devServer = await start(false)
    const remove = vi.spyOn(
      globalThis.__TANSTACK_EVENT_TARGET__!,
      'removeEventListener',
    )

    await devServer.close()

    expect(
      EVENTS.map(
        (event) => remove.mock.calls.filter(([type]) => type === event).length,
      ),
    ).toStrictEqual([1, 1, 1, 1])
  })

  // Vite skips `closeBundle` when the `buildEnd` of any plugin throws.
  describe("when the 'buildEnd' of another plugin throws", () => {
    const failingPlugin = () => {
      const buildEnd = vi.fn<() => void>(() => {
        throw new Error('buildEnd failed')
      })
      return { name: 'failing-build-end', buildEnd }
    }

    it('should keep one listener per event when the HTTP server restarts', async () => {
      const plugin = failingPlugin()
      const devServer = await start(false, [plugin])

      for (let i = 0; i < 3; i++) {
        await devServer.restart()
      }

      expect(plugin.buildEnd).toHaveBeenCalledWith()
      expect(countListeners()).toStrictEqual([1, 1, 1, 1])
      requestInstall()
      expect(installPackage).toHaveBeenCalledTimes(1)
    })

    it('should remove the listeners when the HTTP server closes', async () => {
      const plugin = failingPlugin()
      const devServer = await start(false, [plugin])

      await devServer.close()

      expect(plugin.buildEnd).toHaveBeenCalledWith()
      expect(countListeners()).toStrictEqual([0, 0, 0, 0])
    })
  })
})
