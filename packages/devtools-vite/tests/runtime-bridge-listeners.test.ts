// @vitest-environment node

import { getEventListeners } from 'node:events'
import { createServer } from 'vite'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { devtools } from '../src/plugin'
import type { Plugin, ViteDevServer } from 'vite'

const countListeners = () =>
  getEventListeners(
    globalThis.__TANSTACK_EVENT_TARGET__!,
    'tanstack-devtools-global',
  ).length

describe('runtime bridge listeners', () => {
  let server: ViteDevServer | undefined

  const start = async (
    middlewareMode: boolean,
    otherPlugins: Array<Plugin> = [],
  ) => {
    server = await createServer({
      configFile: false,
      logLevel: 'silent',
      optimizeDeps: { noDiscovery: true },
      plugins: [devtools(), ...otherPlugins],
      server: { middlewareMode, port: 0, ws: false, watch: null },
    })
    if (!middlewareMode) {
      await server.listen()
    }
    return server
  }

  beforeEach(() => {
    globalThis.__TANSTACK_EVENT_TARGET__ = new EventTarget()
  })

  afterEach(async () => {
    await server?.close()
    server = undefined
    globalThis.__TANSTACK_EVENT_TARGET__ = null
  })

  describe.each([
    ['with an HTTP server', false],
    ['in middleware mode', true],
  ])('%s', (_, middlewareMode) => {
    it('should only keep the listener of the new server when the server restarts', async () => {
      const devServer = await start(middlewareMode)
      expect(countListeners()).toBe(1)

      for (let i = 0; i < 3; i++) {
        await devServer.restart()
      }

      expect(countListeners()).toBe(1)
      const send = vi.spyOn(devServer.environments.ssr.hot, 'send')
      const event = { type: 'test:event', payload: {}, pluginId: 'test' }
      globalThis.__TANSTACK_EVENT_TARGET__!.dispatchEvent(
        new CustomEvent('tanstack-devtools-global', { detail: event }),
      )
      expect(send).toHaveBeenCalledExactlyOnceWith('tsd:to-client', event)
    })

    it('should remove the listener when the server closes', async () => {
      const devServer = await start(middlewareMode)
      expect(countListeners()).toBe(1)

      await devServer.close()

      expect(countListeners()).toBe(0)
    })
  })

  it('should remove the listener only once when the HTTP server closes', async () => {
    const devServer = await start(false)
    const remove = vi.spyOn(
      globalThis.__TANSTACK_EVENT_TARGET__!,
      'removeEventListener',
    )

    await devServer.close()

    expect(
      remove.mock.calls.filter(([type]) => type === 'tanstack-devtools-global'),
    ).toHaveLength(1)
  })

  // Vite skips `closeBundle` when the `buildEnd` of any plugin throws.
  describe("when the 'buildEnd' of another plugin throws", () => {
    const failingPlugin = () => {
      const buildEnd = vi.fn<() => void>(() => {
        throw new Error('buildEnd failed')
      })
      return { name: 'failing-build-end', buildEnd }
    }

    it('should only keep the listener of the new server when the HTTP server restarts', async () => {
      const plugin = failingPlugin()
      const devServer = await start(false, [plugin])

      for (let i = 0; i < 3; i++) {
        await devServer.restart()
      }

      expect(plugin.buildEnd).toHaveBeenCalledWith()
      expect(countListeners()).toBe(1)
      const send = vi.spyOn(devServer.environments.ssr.hot, 'send')
      const event = { type: 'test:event', payload: {}, pluginId: 'test' }
      globalThis.__TANSTACK_EVENT_TARGET__!.dispatchEvent(
        new CustomEvent('tanstack-devtools-global', { detail: event }),
      )
      expect(send).toHaveBeenCalledExactlyOnceWith('tsd:to-client', event)
    })

    it('should remove the listener when the HTTP server closes', async () => {
      const plugin = failingPlugin()
      const devServer = await start(false, [plugin])
      expect(countListeners()).toBe(1)

      await devServer.close()

      expect(plugin.buildEnd).toHaveBeenCalledWith()
      expect(countListeners()).toBe(0)
    })
  })
})
