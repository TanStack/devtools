// @vitest-environment node

import { getEventListeners } from 'node:events'
import { createServer } from 'vite'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { devtools } from '../src/plugin'
import type { ViteDevServer } from 'vite'

const countListeners = () =>
  getEventListeners(
    globalThis.__TANSTACK_EVENT_TARGET__!,
    'tanstack-devtools-global',
  ).length

describe('runtime bridge listeners', () => {
  let server: ViteDevServer | undefined

  const start = async (middlewareMode: boolean) => {
    server = await createServer({
      configFile: false,
      logLevel: 'silent',
      optimizeDeps: { noDiscovery: true },
      plugins: [devtools()],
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
})
