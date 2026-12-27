// @vitest-environment node

import { EventEmitter } from 'node:events'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { devtools } from '../src/plugin'
import type { Plugin } from 'vite'

type Middleware = (req: any, res: any, next: () => void) => void

function sendServerLog(url: string) {
  return fetch(`${url}/__tsd/console-pipe/server`, {
    method: 'POST',
    body: JSON.stringify({
      entries: [{ level: 'log', args: ['hello'], timestamp: 1 }],
    }),
  })
}

describe('server console piping', () => {
  function setup(options: { https: boolean; enabled?: boolean }) {
    const plugins: Array<Plugin> = devtools({
      eventBusConfig: { enabled: false },
      consolePiping: { enabled: options.enabled },
    })
    const find = (name: string) => plugins.find((p) => p.name === name)! as any
    const { configureServer, closeBundle } = find(
      '@tanstack/devtools:custom-server',
    )
    const { load } = find('@tanstack/devtools:console-pipe-transform')

    // Sets up a dev server as Vite does. In middleware mode it has no
    // `httpServer`.
    async function start(httpServer: EventEmitter | null = null) {
      const middlewares: Array<Middleware> = []
      const environments = { client: {}, ssr: {} }
      await configureServer({
        config: {
          server: { https: options.https ? {} : undefined, port: 5173 },
        },
        environments,
        httpServer,
        middlewares: { use: (fn: Middleware) => middlewares.push(fn) },
      })

      return {
        // The URL that is written into the console pipe for the server runtime.
        url: /VITE_SERVER_URL = "(.*)"/.exec(
          load.handler('\0virtual:tanstack-devtools-console-pipe'),
        )![1]!,
        connectBrowser() {
          const write = vi.fn<(data: string) => void>()
          const req = Object.assign(new EventEmitter(), {
            method: 'GET',
            url: '/__tsd/console-pipe/sse',
            headers: { host: 'localhost' },
            socket: {},
          })
          const res = { setHeader: () => {}, flushHeaders: () => {}, write }
          middlewares.forEach((fn) => fn(req, res, () => {}))
          return write
        },
        close() {
          for (const environment of Object.values(environments)) {
            closeBundle.call({ environment })
          }
        },
      }
    }

    return start
  }

  let server: Awaited<ReturnType<ReturnType<typeof setup>>>

  afterEach(() => {
    server.close()
  })

  it('should send server logs to the browser with HTTPS', async () => {
    server = await setup({ https: true })()
    const browser = server.connectBrowser()
    await sendServerLog(server.url)

    expect(server.url).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/)
    expect(browser).toHaveBeenCalledExactlyOnceWith(
      'data: {"entries":[{"level":"log","args":["hello"],"source":"server","timestamp":1}]}\n\n',
    )
  })

  it('should keep the URL and only use the new server after a restart', async () => {
    const start = setup({ https: true })
    const oldServer = await start()
    const oldBrowser = oldServer.connectBrowser()
    // Vite sets up the new server before it closes the old one.
    server = await start()
    oldServer.close()
    const browser = server.connectBrowser()
    await sendServerLog(oldServer.url)

    expect(server.url).toBe(oldServer.url)
    expect(browser).toHaveBeenCalledTimes(1)
    expect(oldBrowser).not.toHaveBeenCalled()
  })

  // Vite skips `closeBundle` when the `buildEnd` of any plugin throws.
  it("should disconnect when only the 'httpServer' closes", async () => {
    const httpServer = new EventEmitter()
    server = await setup({ https: true })(httpServer)
    const browser = server.connectBrowser()
    httpServer.emit('close')
    await sendServerLog(server.url)

    expect(browser).not.toHaveBeenCalled()
  })

  it.each([
    ['with HTTP', { https: false }],
    ['when console piping is disabled', { https: true, enabled: false }],
  ])('should use the dev server %s', async (_, options) => {
    server = await setup(options)()

    expect(server.url).toBe('http://localhost:5173')
  })
})
