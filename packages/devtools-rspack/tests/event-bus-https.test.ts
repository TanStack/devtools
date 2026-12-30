// @vitest-environment node

import http from 'node:http'
import { networkInterfaces } from 'node:os'
import { getDevtoolsConnection } from '@tanstack/devtools-bundler-core'
import { ServerEventBus } from '@tanstack/devtools-event-bus/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TanStackDevtoolsRspackPlugin } from '../src/plugin'
import type { AddressInfo, Socket } from 'node:net'
import type { TanStackDevtoolsConfig } from '@tanstack/devtools-bundler-core'

type Middleware = (
  req: http.IncomingMessage,
  res: http.ServerResponse,
  next: () => void,
) => void

const servers: Array<http.Server> = []
const sockets = new Map<http.Server, Set<Socket>>()

function createPlugin(
  eventBusConfig: TanStackDevtoolsConfig['eventBusConfig'] = {},
  count = 1,
) {
  const beforeCompile: Array<() => Promise<unknown>> = []
  const compiler = {
    options: { mode: 'development', devServer: {} as any },
    hooks: {
      beforeCompile: {
        tap: () => {},
        tapPromise: (_name: string, fn: () => Promise<unknown>) =>
          beforeCompile.push(fn),
      },
      done: { tap: () => {} },
    },
  }
  for (let i = 0; i < count; i++) {
    new TanStackDevtoolsRspackPlugin({
      eventBusConfig,
      consolePiping: { enabled: false },
    }).apply(compiler)
  }

  // Does what `@rspack/dev-server` does, but without TLS, as the plugin only
  // reads `isTlsServer`.
  return async (options: Record<string, unknown> = {}, isTlsServer = true) => {
    let middlewares: Array<{ middleware: Middleware }> = []
    const server = http.createServer((req, res) => {
      const run = (index: number) => {
        const entry = middlewares[index]
        if (entry) entry.middleware(req, res, () => run(index + 1))
        else res.writeHead(404).end('app')
      }
      run(0)
    })
    servers.push(server)
    const open = new Set<Socket>()
    sockets.set(server, open)
    server.on('connection', (socket) => open.add(socket))
    middlewares = compiler.options.devServer.setupMiddlewares([], {
      options: { port: 0, ...options },
      isTlsServer,
      server,
    })
    await new Promise<void>((resolve) => server.listen(0, resolve))
    await Promise.all(beforeCompile.map((fn) => fn()))
    return { server, port: (server.address() as AddressInfo).port }
  }
}

// The dev server destroys all sockets too, also those of WebSockets
const close = (server: http.Server) =>
  new Promise((resolve) => {
    server.close(resolve)
    sockets.get(server)?.forEach((socket) => socket.destroy())
  })

const send = (
  port: number,
  {
    host = '127.0.0.1',
    headers,
  }: { host?: string | undefined; headers?: Record<string, string> } = {},
) =>
  fetch(`http://${host}:${port}/__devtools/send`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ type: 'test:event' }),
  })

function openWebSocket(port: number) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/__devtools/ws`)
  return new Promise<WebSocket>((resolve, reject) => {
    ws.onopen = () => resolve(ws)
    ws.onerror = () => reject(new Error('The WebSocket did not open'))
  })
}

describe('event bus with an HTTPS dev server', () => {
  const onEvent = vi.fn<(event: Event) => void>()

  beforeEach(() => {
    vi.stubEnv('NODE_ENV', 'development')
    vi.stubEnv('CI', 'true')
    globalThis.__TANSTACK_EVENT_TARGET__ = new EventTarget()
    globalThis.__TANSTACK_EVENT_TARGET__.addEventListener('test:event', onEvent)
  })

  afterEach(async () => {
    await Promise.all(servers.splice(0).map(close))
    globalThis.__TANSTACK_DEVTOOLS_SERVER__?.close()
    globalThis.__TANSTACK_DEVTOOLS_SERVER__ = null
    globalThis.__TANSTACK_DEVTOOLS_WSS_SERVER__ = null
    globalThis.__TANSTACK_EVENT_TARGET__ = null
    onEvent.mockClear()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('should connect the browser to the port the dev server listens on', async () => {
    const { port } = await createPlugin({ port: 4777 })()
    expect(getDevtoolsConnection()).toStrictEqual({
      port,
      host: 'localhost',
      protocol: 'https',
    })
    expect(globalThis.__TANSTACK_DEVTOOLS_SERVER__ ?? null).toBeNull()
  })

  it('should receive and send events over WebSocket', async () => {
    const { port } = await createPlugin()()
    const ws = await openWebSocket(port)
    const received = new Promise((resolve) => {
      ws.onmessage = (event) => resolve(JSON.parse(event.data))
    })
    ws.send(JSON.stringify({ type: 'test:event' }))
    await vi.waitFor(() => expect(onEvent).toHaveBeenCalledTimes(1))

    globalThis.__TANSTACK_EVENT_TARGET__!.dispatchEvent(
      new CustomEvent('tanstack-dispatch-event', {
        detail: { type: 'test:reply' },
      }),
    )
    await expect(received).resolves.toStrictEqual({ type: 'test:reply' })
  })

  it('should answer the requests of the event bus before the app does', async () => {
    const { port } = await createPlugin()()
    const sse = await fetch(`http://127.0.0.1:${port}/__devtools/sse`)
    expect(sse.headers.get('content-type')).toBe('text/event-stream')
    await sse.body!.cancel()

    expect((await send(port)).status).toBe(200)
    await vi.waitFor(() => expect(onEvent).toHaveBeenCalledTimes(1))

    const other = await fetch(`http://127.0.0.1:${port}/__devtools/other`)
    await expect(other.text()).resolves.toBe('app')
  })

  it('should attach to the new server when the dev server restarts', async () => {
    const startDevServer = createPlugin()
    const first = await startDevServer()
    await close(first.server)
    const { port } = await startDevServer()

    expect(getDevtoolsConnection().port).toBe(port)
    ;(await openWebSocket(port)).send(JSON.stringify({ type: 'test:event' }))
    await vi.waitFor(() => expect(onEvent).toHaveBeenCalledTimes(1))
  })

  it('should attach once when the dev server has two plugins', async () => {
    const { server, port } = await createPlugin({}, 2)()
    expect(server.listenerCount('upgrade')).toBe(1)
    ;(await openWebSocket(port)).send(JSON.stringify({ type: 'test:event' }))
    await vi.waitFor(() => expect(onEvent).toHaveBeenCalledTimes(1))
  })

  it('should refuse other origins', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { port } = await createPlugin()()
    const response = await send(port, {
      headers: { origin: 'https://other.example' },
    })
    expect(response.status).toBe(403)
    expect(onEvent).not.toHaveBeenCalled()
  })

  it.each(['x-forwarded-for', 'forwarded'])(
    "should leave requests with a '%s' header to the app",
    async (header) => {
      const { port } = await createPlugin()()
      const response = await send(port, {
        headers: { [header]: '203.0.113.1' },
      })
      expect(response.status).toBe(404)
      expect(onEvent).not.toHaveBeenCalled()
    },
  )

  it('should leave requests and WebSockets of other devices to the app', async () => {
    const { server, port } = await createPlugin()()
    // Runs before the listener of the event bus
    const pretendRemote = (req: http.IncomingMessage) =>
      Object.defineProperty(req.socket, 'remoteAddress', {
        value: '203.0.113.1',
      })
    server.prependListener('request', pretendRemote)
    server.prependListener('upgrade', pretendRemote)
    server.on('upgrade', (_req, socket) => socket.destroy())

    expect((await send(port)).status).toBe(404)
    await expect(openWebSocket(port)).rejects.toThrow('did not open')
    expect(onEvent).not.toHaveBeenCalled()
  })

  it.each([
    ['127.0.0.1', '127.0.1.1', 200],
    ['::ffff:127.0.0.1', '::ffff:127.0.1.1', 200],
    ['203.0.113.1', '127.0.0.1', 404],
    ['127.0.0.1', '203.0.113.1', 404],
  ])(
    'should answer a request from %s to %s with status %i',
    async (remoteAddress, localAddress, status) => {
      const { server, port } = await createPlugin()()
      // Runs before the listener of the event bus
      server.prependListener('request', (req) =>
        Object.defineProperties(req.socket, {
          remoteAddress: { value: remoteAddress },
          localAddress: { value: localAddress },
        }),
      )
      expect((await send(port)).status).toBe(status)
    },
  )

  it('should ignore an HTTP/2 request that has lost its socket', async () => {
    const { server } = await createPlugin()()
    const req = { url: '/', headers: {}, socket: undefined }
    const respond = server.listeners('request').at(-1)!
    expect(() => respond.call(server, req, {})).not.toThrow()
  })

  const address = Object.values(networkInterfaces())
    .flat()
    .find((entry) => entry?.family === 'IPv4' && !entry.internal)?.address

  it.skipIf(!address)(
    'should accept this machine at its network address',
    async () => {
      const { port } = await createPlugin()()
      expect((await send(port, { host: address })).status).toBe(200)
    },
  )

  it.each([
    [undefined, undefined, 'localhost'],
    [undefined, '0.0.0.0', 'localhost'],
    [undefined, '::', 'localhost'],
    [undefined, 'my-app.test', 'my-app.test'],
    [undefined, '::1', '[::1]'],
    ['bus.test', 'my-app.test', 'bus.test'],
  ])(
    "should use the host for 'eventBusConfig.host' %s and 'devServer.host' %s",
    async (busHost, host, expected) => {
      await createPlugin({ host: busHost })({ host })
      expect(getDevtoolsConnection().host).toBe(expected)
    },
  )

  it("should prefer the dev server over 'eventBusConfig.httpServer'", async () => {
    const httpServer = http.createServer()
    const { port } = await createPlugin({ httpServer })()
    expect(getDevtoolsConnection()).toMatchObject({ port, protocol: 'https' })
    expect(httpServer.listenerCount('upgrade')).toBe(0)
  })

  it.each([
    ['with HTTP', {}, false],
    ["with 'ipc'", { ipc: '/tmp/dev.sock' }, true],
  ])('should use a standalone server %s', async (_name, options, isTls) => {
    const start = vi.spyOn(ServerEventBus.prototype, 'start')
    const { server, port } = await createPlugin({ port: 0 })(options, isTls)
    expect(start).toHaveBeenCalledTimes(1)
    expect(getDevtoolsConnection().protocol).toBe('http')
    expect(getDevtoolsConnection().port).not.toBe(port)
    expect(server.listenerCount('upgrade')).toBe(0)
  })
})
