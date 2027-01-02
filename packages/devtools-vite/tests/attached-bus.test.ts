// @vitest-environment node

import { createServer as createHttpServer, request } from 'node:http'
import { connect, createServer as createHttp2Server } from 'node:http2'
import { createServer } from 'vite'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { devtools } from '../src/plugin'
import type { AddressInfo } from 'node:net'
import type { ViteDevServer } from 'vite'

// Checking for outdated dependencies runs the package manager.
vi.mock(import('@tanstack/devtools-bundler-core'), async (importOriginal) => ({
  ...(await importOriginal()),
  emitOutdatedDeps: () => Promise.resolve(null),
}))

const event = { type: 'test:event', payload: { foo: 'bar' }, pluginId: 'test' }

interface Response {
  status: number | undefined
  body: string
}

type Send = (
  port: number,
  method: string,
  path: string,
  options?: { body?: string; until?: string },
) => Promise<Response>

// Both resolve when the response ends, or once its body contains `until`.
const sendHttp1: Send = (port, method, path, { body, until } = {}) =>
  new Promise((resolve, reject) => {
    const req = request({ host: 'localhost', port, method, path }, (res) => {
      const response: Response = { status: res.statusCode, body: '' }
      res.on('data', (chunk) => {
        response.body += chunk
        if (until && response.body.includes(until)) {
          resolve(response)
          req.destroy()
        }
      })
      res.on('end', () => resolve(response))
    })
    req.on('error', reject)
    req.end(body)
  })

const sendHttp2: Send = (port, method, path, { body, until } = {}) =>
  new Promise((resolve, reject) => {
    const session = connect(`http://localhost:${port}`)
    session.on('error', reject)
    const req = session.request({ ':method': method, ':path': path })
    const response: Response = { status: undefined, body: '' }
    req.on('response', (headers) => {
      response.status = headers[':status']
    })
    req.on('data', (chunk) => {
      response.body += chunk
      if (until && response.body.includes(until)) {
        resolve(response)
        session.destroy()
      }
    })
    req.on('end', () => {
      resolve(response)
      session.close()
    })
    req.on('error', reject)
    req.end(body)
  })

// With `server.https`, the event bus is attached to the server that also runs
// Vite's middlewares. This sets up the same without needing a certificate.
describe.each([
  {
    protocol: 'HTTP/1.1',
    createHttp: () => createHttpServer(),
    send: sendHttp1,
  },
  {
    protocol: 'HTTP/2',
    createHttp: () => createHttp2Server(),
    send: sendHttp2,
  },
])(
  "event bus attached to Vite's server over $protocol",
  ({ createHttp, send }) => {
    let vite: ViteDevServer
    let httpServer: ReturnType<typeof createHttp>

    async function start(busEnabled = true) {
      vite = await createServer({
        configFile: false,
        root: import.meta.dirname,
        logLevel: 'silent',
        optimizeDeps: { noDiscovery: true },
        server: { middlewareMode: true, ws: false, watch: null },
        plugins: [
          devtools({
            eventBusConfig: { enabled: busEnabled, httpServer },
            consolePiping: { enabled: false },
          }),
        ],
      })
      return new Promise<number>((resolve) => {
        httpServer.listen(0, 'localhost', () =>
          resolve((httpServer.address() as AddressInfo).port),
        )
      })
    }

    beforeEach(() => {
      // The event bus only starts in development.
      vi.stubEnv('NODE_ENV', 'development')
      globalThis.__TANSTACK_EVENT_TARGET__ = new EventTarget()
      httpServer = createHttp()
      // Vite answers before the event bus, as it does with `server.https`.
      httpServer.on('request', (req: any, res: any) =>
        vite.middlewares(req, res),
      )
    })

    afterEach(async () => {
      httpServer.close()
      await vite.close()
      globalThis.__TANSTACK_DEVTOOLS_WSS_SERVER__?.close()
      globalThis.__TANSTACK_DEVTOOLS_WSS_SERVER__ = null
      globalThis.__TANSTACK_EVENT_TARGET__ = null
      vi.unstubAllEnvs()
    })

    it('should pass a posted event to the server listeners', async () => {
      const port = await start()
      const listener = vi.fn<(e: Event) => void>()
      globalThis.__TANSTACK_EVENT_TARGET__!.addEventListener(
        event.type,
        listener,
      )

      const response = await send(port, 'POST', '/__devtools/send', {
        body: JSON.stringify(event),
      })

      expect(response).toStrictEqual({ status: 200, body: '' })
      await vi.waitFor(() => expect(listener).toHaveBeenCalledTimes(1))
      expect(listener.mock.calls[0]![0]).toHaveProperty('detail', event)
    })

    it('should only send events over server-sent events', async () => {
      const port = await start()
      const data = `data: ${JSON.stringify(event)}\n\n`

      const response = send(port, 'GET', '/__devtools/sse', { until: data })
      // Leave Vite the time to answer the request as well.
      await new Promise((resolve) => setTimeout(resolve, 200))
      globalThis.__TANSTACK_EVENT_TARGET__!.dispatchEvent(
        new CustomEvent('tanstack-dispatch-event', { detail: event }),
      )

      await expect(response).resolves.toStrictEqual({
        status: 200,
        body: `\n${data}`,
      })
    })

    it('should let Vite answer when no event bus is attached', async () => {
      const port = await start(false)

      const response = await send(port, 'POST', '/__devtools/send')

      expect(response.status).toBe(404)
    })
  },
)
