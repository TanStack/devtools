// @vitest-environment node

import { createServer as createHttpServer } from 'node:http'
import { createServer as createNetServer } from 'node:net'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { devtools } from '../src/plugin'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import type { Plugin } from 'vite'

function listen(server: Server, port: number) {
  return new Promise<number>((resolve) => {
    server.listen(port, 'localhost', () =>
      resolve((server.address() as AddressInfo).port),
    )
  })
}

function getFreePort() {
  return new Promise<number>((resolve) => {
    const server = createNetServer().listen(0, 'localhost', () => {
      const { port } = server.address() as AddressInfo
      server.close(() => resolve(port))
    })
  })
}

// Runs `configureServer` before `httpServer` listens, as Vite does, and returns
// a function that reads the connection from the module the browser code imports.
async function setup(options: {
  https: boolean
  httpServer: Server | null
  busPort: number
  busHttpServer?: Server
}) {
  const plugins: Array<Plugin> = devtools({
    eventBusConfig: {
      port: options.busPort,
      httpServer: options.busHttpServer,
    },
    consolePiping: { enabled: false },
  })
  const find = (name: string) => plugins.find((p) => p.name === name)!

  const configureServer = find('@tanstack/devtools:custom-server')
    .configureServer as unknown as (server: unknown) => Promise<void>
  await configureServer({
    config: {
      server: {
        https: options.https ? {} : undefined,
        host: 'localhost',
        port: 5173,
      },
    },
    httpServer: options.httpServer,
    middlewares: { use: () => {} },
  })

  const { handler } = find('@tanstack/devtools:connection-injection')
    .load as unknown as { handler: (id: string) => string }
  return async () => {
    const code = handler('\0virtual:tanstack-devtools-connection')
    const connection = await import(
      /* @vite-ignore */ `data:text/javascript,${encodeURIComponent(code)}`
    )
    return [
      connection.__TANSTACK_DEVTOOLS_PROTOCOL__,
      connection.__TANSTACK_DEVTOOLS_HOST__,
      connection.__TANSTACK_DEVTOOLS_PORT__,
    ]
  }
}

describe('injected event bus connection', () => {
  let httpServer: Server
  let busPort: number

  beforeEach(async () => {
    // The event bus only starts in development.
    vi.stubEnv('NODE_ENV', 'development')
    httpServer = createHttpServer()
    busPort = await getFreePort()
  })

  afterEach(() => {
    httpServer.close()
    globalThis.__TANSTACK_DEVTOOLS_SERVER__?.close()
    globalThis.__TANSTACK_DEVTOOLS_WSS_SERVER__?.close()
    globalThis.__TANSTACK_DEVTOOLS_SERVER__ = null
    globalThis.__TANSTACK_DEVTOOLS_WSS_SERVER__ = null
    globalThis.__TANSTACK_EVENT_TARGET__ = null
    vi.unstubAllEnvs()
  })

  it('should use the port Vite ends up listening on with HTTPS', async () => {
    const connection = await setup({ https: true, httpServer, busPort })
    const vitePort = await listen(httpServer, 0)

    expect(vitePort).not.toBe(busPort)
    await expect(connection()).resolves.toStrictEqual([
      'https',
      'localhost',
      vitePort,
    ])
  })

  it('should use the port Vite falls back to when the first one is taken', async () => {
    const blocker = createHttpServer()
    const takenPort = await listen(blocker, 0)
    const connection = await setup({ https: true, httpServer, busPort })

    // Vite retries on the same server, so 'listening' only fires once.
    const vitePort = await new Promise<number>((resolve) => {
      httpServer.once('error', () => resolve(listen(httpServer, 0)))
      httpServer.listen(takenPort, 'localhost')
    })
    blocker.close()

    expect(vitePort).not.toBe(takenPort)
    await expect(connection()).resolves.toStrictEqual([
      'https',
      'localhost',
      vitePort,
    ])
  })

  it('should use HTTP when there is no Vite server to attach to in middleware mode', async () => {
    const connection = await setup({ https: true, httpServer: null, busPort })

    await expect(connection()).resolves.toStrictEqual([
      'http',
      'localhost',
      busPort,
    ])
  })

  it('should attach to the configured server in middleware mode', async () => {
    const connection = await setup({
      https: true,
      httpServer: null,
      busPort,
      busHttpServer: httpServer,
    })
    const port = await listen(httpServer, 0)

    await expect(connection()).resolves.toStrictEqual([
      'https',
      'localhost',
      port,
    ])
  })

  it('should keep the configured port when the bus does not attach to the server', async () => {
    // The bus does not start outside development.
    vi.stubEnv('NODE_ENV', 'test')
    const connection = await setup({ https: true, httpServer, busPort })
    await listen(httpServer, 0)

    await expect(connection()).resolves.toStrictEqual([
      'https',
      'localhost',
      busPort,
    ])
  })

  it('should keep the port of the standalone event bus with HTTP', async () => {
    const connection = await setup({ https: false, httpServer, busPort })
    await listen(httpServer, 0)

    await expect(connection()).resolves.toStrictEqual([
      'http',
      'localhost',
      busPort,
    ])
  })
})
