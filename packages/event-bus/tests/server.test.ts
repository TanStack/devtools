import { once as onceEvent } from 'node:events'
import http from 'node:http'
import { connect } from 'node:net'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WebSocket } from 'ws'
import { ClientEventBus } from '../src/client/client'
import { ServerEventBus } from '../src/server/server'
import type { ServerEventBusConfig } from '../src/server/server'

// Clear globalThis between tests to avoid cross-test contamination
function clearGlobals() {
  globalThis.__TANSTACK_DEVTOOLS_SERVER__ = null
  globalThis.__TANSTACK_DEVTOOLS_WSS_SERVER__ = null
  globalThis.__TANSTACK_EVENT_TARGET__ = null
}

function listen(server: http.Server) {
  return new Promise<number>((resolve) => {
    server.listen(0, 'localhost', () => {
      const address = server.address()
      if (typeof address === 'object' && address) resolve(address.port)
    })
  })
}

const once = { onServer: 1, onClient: 1 }

// Connects to the event bus as a browser does and sends one event each way.
// Returns how many times each event arrived.
async function exchangeEvents(port: number) {
  const target = globalThis.__TANSTACK_EVENT_TARGET__!
  const onServer = vi.fn<(event: Event) => void>()
  const onClient = vi.fn<(data: string) => void>()
  target.addEventListener('test:from-client', onServer)

  const socket = new WebSocket(`ws://localhost:${port}/__devtools/ws`)
  socket.on('message', (data) => onClient(data.toString()))
  try {
    await new Promise((resolve, reject) => {
      socket.once('open', resolve)
      socket.once('error', reject)
    })
    socket.send(JSON.stringify({ type: 'test:from-client' }))
    target.dispatchEvent(
      new CustomEvent('tanstack-dispatch-event', {
        detail: { type: 'test:from-server' },
      }),
    )
    await vi.waitUntil(
      () => onServer.mock.calls.length > 0 && onClient.mock.calls.length > 0,
    )
    return {
      onServer: onServer.mock.calls.length,
      onClient: onClient.mock.calls.length,
    }
  } finally {
    socket.terminate()
    target.removeEventListener('test:from-client', onServer)
  }
}

// An address reserved for documentation, which no machine has
const unavailable = { port: 0, host: '192.0.2.1' }

describe('ServerEventBus', () => {
  let bus: ServerEventBus
  const originalNodeEnv = process.env.NODE_ENV

  beforeEach(() => {
    clearGlobals()
    process.env.NODE_ENV = 'development'
  })

  afterEach(async () => {
    bus.stop()
    clearGlobals()
    process.env.NODE_ENV = originalNodeEnv
    // Small delay to let servers fully close
    await new Promise((resolve) => setTimeout(resolve, 50))
  })

  describe('constructor', () => {
    it('should initialize with default config', () => {
      bus = new ServerEventBus()
      expect(bus.port).toBe(4206)
    })

    it('should accept custom port', () => {
      bus = new ServerEventBus({ port: 9999 })
      expect(bus.port).toBe(9999)
    })

    it('should log when debug is enabled', () => {
      const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
      bus = new ServerEventBus({ debug: true })
      expect(logSpy).toHaveBeenCalledWith(
        '🌴 [tanstack-devtools:server-bus] ',
        'Initializing server event bus',
      )
      logSpy.mockRestore()
    })

    it('should not log when debug is disabled', () => {
      const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
      bus = new ServerEventBus({ debug: false })
      expect(logSpy).not.toHaveBeenCalled()
      logSpy.mockRestore()
    })
  })

  describe('start() - standalone mode', () => {
    it('should start and resolve with a port', async () => {
      bus = new ServerEventBus({ port: 0 }) // port 0 = OS-assigned
      const port = await bus.start()
      expect(port).toBeGreaterThan(0)
      expect(bus.port).toBe(port)
    })

    it('should create its own HTTP server in standalone mode', async () => {
      bus = new ServerEventBus({ port: 0 })
      await bus.start()
      expect(globalThis.__TANSTACK_DEVTOOLS_SERVER__).not.toBeNull()
    })

    it('should create a WebSocket server in standalone mode', async () => {
      bus = new ServerEventBus({ port: 0 })
      await bus.start()
      expect(globalThis.__TANSTACK_DEVTOOLS_WSS_SERVER__).not.toBeNull()
    })

    it('should resolve immediately in non-development environment', async () => {
      process.env.NODE_ENV = 'production'
      bus = new ServerEventBus({ port: 5555 })
      const port = await bus.start()
      expect(port).toBe(5555)
      // No server should be created
      expect(globalThis.__TANSTACK_DEVTOOLS_SERVER__).toBeNull()
    })

    it('should resolve immediately if server is already running (HMR guard)', async () => {
      bus = new ServerEventBus({ port: 0 })
      await bus.start()
      const server = globalThis.__TANSTACK_DEVTOOLS_SERVER__
      // Create a new bus that picks up globalThis servers
      const bus2 = new ServerEventBus({ port: 0 })
      const port2 = await bus2.start()
      // Should resolve with the port in use without creating new server
      expect(port2).toBe(bus.port)
      expect(globalThis.__TANSTACK_DEVTOOLS_SERVER__).toBe(server)
      await expect(exchangeEvents(port2)).resolves.toStrictEqual(once)
    })

    it('should handle EADDRINUSE by falling back to OS-assigned port', async () => {
      // Occupy a port on localhost first
      const blocker = http.createServer()
      const blockerPort = await new Promise<number>((resolve) => {
        blocker.listen(0, 'localhost', () => {
          const addr = blocker.address()
          if (typeof addr === 'object' && addr) resolve(addr.port)
        })
      })

      try {
        // Ensure globals are clean so the bus creates a fresh server
        clearGlobals()
        bus = new ServerEventBus({ port: blockerPort, host: 'localhost' })
        const port = await bus.start()
        // Should get a different port since the preferred one was in use
        expect(port).toBeGreaterThan(0)
        // The port should be different from the blocked port since EADDRINUSE triggers fallback
        expect(port).not.toBe(blockerPort)

        // A dev server restart creates a new bus with the same config
        const bus2 = new ServerEventBus({
          port: blockerPort,
          host: 'localhost',
        })
        await expect(bus2.start()).resolves.toBe(port)
      } finally {
        blocker.close()
      }
    })

    it('should pass host to server.listen', async () => {
      bus = new ServerEventBus({ port: 0, host: '127.0.0.1' })
      const port = await bus.start()
      expect(port).toBeGreaterThan(0)
    })

    it.each([
      ['EADDRNOTAVAIL', unavailable],
      // `listen` throws this one instead of emitting it
      ['ERR_SOCKET_BAD_PORT', { port: 70000 }],
    ])(
      'should reject with %s and leave nothing running',
      async (code, config) => {
        bus = new ServerEventBus(config)
        await expect(bus.start()).rejects.toMatchObject({ code })
        expect(globalThis.__TANSTACK_DEVTOOLS_SERVER__).toBeNull()
        expect(globalThis.__TANSTACK_DEVTOOLS_WSS_SERVER__).toBeNull()

        const connected = vi.fn<(event: Event) => void>()
        const target = globalThis.__TANSTACK_EVENT_TARGET__!
        target.addEventListener('tanstack-connect-success', connected)
        target.dispatchEvent(new CustomEvent('tanstack-connect'))
        expect(connected).not.toHaveBeenCalled()

        // A dev server restart creates a new bus, here with a fixed config
        bus = new ServerEventBus({ port: 0 })
        await expect(bus.start()).resolves.toBeGreaterThan(0)
        // Event clients that gave up on the failed bus only learn of the new one from this
        expect(connected).toHaveBeenCalledTimes(1)
        target.dispatchEvent(new CustomEvent('tanstack-connect'))
        expect(connected).toHaveBeenCalledTimes(2)
      },
    )

    it('should keep the servers another bus registered when it fails', async () => {
      const failing = new ServerEventBus(unavailable)
      bus = new ServerEventBus({ port: 0 })
      const results = Promise.allSettled([failing.start(), bus.start()])
      const server = globalThis.__TANSTACK_DEVTOOLS_SERVER__
      const wss = globalThis.__TANSTACK_DEVTOOLS_WSS_SERVER__

      await expect(results).resolves.toMatchObject([
        { status: 'rejected' },
        { status: 'fulfilled' },
      ])
      expect(server?.listening).toBe(true)
      expect(globalThis.__TANSTACK_DEVTOOLS_SERVER__).toBe(server)
      expect(globalThis.__TANSTACK_DEVTOOLS_WSS_SERVER__).toBe(wss)
    })

    it('should start its own server if the one it waits for fails', async () => {
      const failing = new ServerEventBus(unavailable)
      const failure = failing.start()
      bus = new ServerEventBus({ port: 0 })

      await expect(
        Promise.allSettled([failure, bus.start()]),
      ).resolves.toMatchObject([
        { status: 'rejected' },
        { status: 'fulfilled' },
      ])
      expect(bus.port).toBeGreaterThan(0)
      expect(globalThis.__TANSTACK_DEVTOOLS_SERVER__?.listening).toBe(true)
    })

    it('should start its own server if the one it took over failed earlier', async () => {
      const failing = new ServerEventBus(unavailable)
      const failure = failing.start()
      bus = new ServerEventBus({ port: 0 })
      await expect(failure).rejects.toMatchObject({ code: 'EADDRNOTAVAIL' })

      await expect(bus.start()).resolves.toBeGreaterThan(0)
      expect(globalThis.__TANSTACK_DEVTOOLS_SERVER__?.listening).toBe(true)
    })

    it('should reject if it is stopped before it listens', async () => {
      bus = new ServerEventBus({ port: 0 })
      const started = bus.start()
      bus.stop()

      await expect(started).rejects.toThrow('stopped before')
      expect(globalThis.__TANSTACK_DEVTOOLS_SERVER__).toBeNull()
      expect(globalThis.__TANSTACK_DEVTOOLS_WSS_SERVER__).toBeNull()
    })

    it('should start its own server if the bus it waits for is stopped', async () => {
      const stopped = new ServerEventBus({ port: 0 })
      const first = stopped.start()
      bus = new ServerEventBus({ port: 0 })
      const second = bus.start()
      stopped.stop()

      await expect(Promise.allSettled([first, second])).resolves.toMatchObject([
        { status: 'rejected' },
        { status: 'fulfilled' },
      ])
      expect(bus.port).toBeGreaterThan(0)
      expect(globalThis.__TANSTACK_DEVTOOLS_SERVER__?.listening).toBe(true)
    })

    it('should not start again after it is stopped while waiting', async () => {
      const first = new ServerEventBus({ port: 0 })
      const started = first.start()
      bus = new ServerEventBus({ port: 0 })
      const waiting = bus.start()
      // Both buses use the same server, so this stops it for the first one too
      bus.stop()

      await expect(
        Promise.allSettled([started, waiting]),
      ).resolves.toMatchObject([{ status: 'rejected' }, { status: 'rejected' }])
      expect(globalThis.__TANSTACK_DEVTOOLS_SERVER__).toBeNull()
    })

    it('should start again right after it is stopped before it listens', async () => {
      bus = new ServerEventBus({ port: 0 })
      const stopped = bus.start()
      bus.stop()
      const started = bus.start()

      await expect(
        Promise.allSettled([stopped, started]),
      ).resolves.toMatchObject([
        { status: 'rejected' },
        { status: 'fulfilled' },
      ])
      expect(globalThis.__TANSTACK_DEVTOOLS_SERVER__?.listening).toBe(true)
    })

    it('should share the server of a bus that is still starting', async () => {
      const first = new ServerEventBus({ port: 0 })
      const started = first.start()
      const server = globalThis.__TANSTACK_DEVTOOLS_SERVER__
      bus = new ServerEventBus({ port: 0 })

      const port = await bus.start()
      expect(server?.listening).toBe(true)
      expect(globalThis.__TANSTACK_DEVTOOLS_SERVER__).toBe(server)
      await expect(started).resolves.toBe(port)
      expect(port).toBeGreaterThan(0)
    })

    it('should answer an upgrade request for another path with 404', async () => {
      bus = new ServerEventBus({ port: 0 })
      const port = await bus.start()
      const socket = new WebSocket(`ws://localhost:${port}/other`)
      socket.on('error', () => {})

      const [, response] = await onceEvent(socket, 'unexpected-response')
      expect(response.statusCode).toBe(404)
      response.destroy()
    })

    it('should keep running on an error after it started listening', async () => {
      bus = new ServerEventBus({ port: 0 })
      const port = await bus.start()
      const server = globalThis.__TANSTACK_DEVTOOLS_SERVER__!

      server.emit('error', Object.assign(new Error(), { code: 'EMFILE' }))

      expect(globalThis.__TANSTACK_DEVTOOLS_SERVER__).toBe(server)
      const response = await fetch(`http://localhost:${port}/__devtools/send`, {
        method: 'POST',
        body: '{}',
      })
      expect(response.status).toBe(200)
    })
  })

  describe('start() - external httpServer mode', () => {
    let externalServer: http.Server

    beforeEach(async () => {
      externalServer = http.createServer()
      await new Promise<void>((resolve) => {
        externalServer.listen(0, () => resolve())
      })
    })

    afterEach(() => {
      externalServer.close()
    })

    it('should not create a standalone server when httpServer is provided', async () => {
      bus = new ServerEventBus({ httpServer: externalServer })
      await bus.start()
      // Should NOT have created its own server in globalThis
      expect(globalThis.__TANSTACK_DEVTOOLS_SERVER__).toBeNull()
    })

    it('should create a WebSocket server when httpServer is provided', async () => {
      bus = new ServerEventBus({ httpServer: externalServer })
      const port = await bus.start()
      await expect(exchangeEvents(port)).resolves.toStrictEqual(once)
    })

    it('should attach to the new server when the dev server restarts', async () => {
      const previousServer = http.createServer()
      await listen(previousServer)
      await new ServerEventBus({ httpServer: previousServer }).start()

      // Vite creates the new server before it closes the previous one
      bus = new ServerEventBus({ httpServer: externalServer })
      const port = await bus.start()
      await expect(exchangeEvents(port)).resolves.toStrictEqual(once)

      await new Promise((resolve) => previousServer.close(resolve))
      expect(previousServer.listenerCount('upgrade')).toBe(0)
      await expect(exchangeEvents(port)).resolves.toStrictEqual(once)
    })

    it('should attach only once to the same server', async () => {
      bus = new ServerEventBus({ httpServer: externalServer })
      const port = await bus.start()

      const bus2 = new ServerEventBus({ httpServer: externalServer })
      await expect(bus2.start()).resolves.toBe(port)
      expect(externalServer.listenerCount('upgrade')).toBe(1)
      await expect(exchangeEvents(port)).resolves.toStrictEqual(once)
    })

    it('should attach again after stop()', async () => {
      const previousBus = new ServerEventBus({ httpServer: externalServer })
      await previousBus.start()
      previousBus.stop()

      bus = new ServerEventBus({ httpServer: externalServer })
      const port = await bus.start()
      await expect(exchangeEvents(port)).resolves.toStrictEqual(once)
    })

    it('should start when a restart switches between a standalone and an external server', async () => {
      const externalBus = new ServerEventBus({ httpServer: externalServer })
      await externalBus.start()

      bus = new ServerEventBus({ port: 0 })
      const port = await bus.start()
      expect(port).not.toBe(externalBus.port)
      await expect(exchangeEvents(port)).resolves.toStrictEqual(once)

      const otherServer = http.createServer()
      const otherPort = await listen(otherServer)
      const otherBus = new ServerEventBus({ httpServer: otherServer })
      await expect(otherBus.start()).resolves.toBe(otherPort)
      await expect(exchangeEvents(otherPort)).resolves.toStrictEqual(once)
      otherServer.close()
    })

    it('should deliver an event to server listeners once with several buses', async () => {
      const otherServer = http.createServer()
      await listen(otherServer)
      await new ServerEventBus({ httpServer: otherServer }).start()
      bus = new ServerEventBus({ httpServer: externalServer })
      await bus.start()

      const listener = vi.fn<(event: Event) => void>()
      const target = globalThis.__TANSTACK_EVENT_TARGET__!
      target.addEventListener('test:event', listener)
      target.dispatchEvent(
        new CustomEvent('tanstack-dispatch-event', {
          detail: { type: 'test:event' },
        }),
      )
      expect(listener).toHaveBeenCalledTimes(1)
      otherServer.close()
    })

    it('should tell event clients that it started', async () => {
      const connected = vi.fn<(event: Event) => void>()
      bus = new ServerEventBus({ httpServer: externalServer })
      globalThis.__TANSTACK_EVENT_TARGET__!.addEventListener(
        'tanstack-connect-success',
        connected,
      )
      await bus.start()
      expect(connected).toHaveBeenCalledTimes(1)
    })

    it('should connect the browser when another listener closes the WebSockets it does not know', async () => {
      // Sends every WebSocket but those of Vite to the app, which accepts none
      externalServer.on('upgrade', async (req, socket) => {
        if (req.headers['sec-websocket-protocol']?.startsWith('vite')) return
        await Promise.resolve()
        socket.destroy()
      })
      bus = new ServerEventBus({ httpServer: externalServer })
      const port = await bus.start()

      const onServer = vi.fn<(event: Event) => void>()
      const onClient = vi.fn<(event: Event) => void>()
      const target = globalThis.__TANSTACK_EVENT_TARGET__!
      target.addEventListener('test:from-client', onServer)
      window.addEventListener('test:from-server', onClient)
      vi.stubGlobal('WebSocket', WebSocket)
      const client = new ClientEventBus({ connectToServerBus: true, port })
      try {
        client.start()
        window.dispatchEvent(
          new CustomEvent('tanstack-dispatch-event', {
            detail: { type: 'test:from-client' },
          }),
        )
        await vi.waitFor(() => expect(onServer).toHaveBeenCalledTimes(1))
        target.dispatchEvent(
          new CustomEvent('tanstack-dispatch-event', {
            detail: { type: 'test:from-server' },
          }),
        )
        await vi.waitFor(() => expect(onClient).toHaveBeenCalledTimes(1))
      } finally {
        client.stop()
        vi.unstubAllGlobals()
        target.removeEventListener('test:from-client', onServer)
        window.removeEventListener('test:from-server', onClient)
      }
    })

    it('should resolve port from external server address', async () => {
      bus = new ServerEventBus({ httpServer: externalServer })
      const port = await bus.start()
      const addr = externalServer.address()
      const expectedPort = typeof addr === 'object' && addr ? addr.port : 0
      expect(port).toBe(expectedPort)
    })

    it('should handle SSE requests on external server', async () => {
      bus = new ServerEventBus({ httpServer: externalServer })
      const port = await bus.start()

      // Make an SSE request
      const response = await new Promise<http.IncomingMessage>((resolve) => {
        http.get(`http://localhost:${port}/__devtools/sse`, (res) => {
          resolve(res)
        })
      })

      expect(response.statusCode).toBe(200)
      expect(response.headers['content-type']).toBe('text/event-stream')
      response.destroy()
    })

    it('should handle POST requests on external server', async () => {
      bus = new ServerEventBus({ httpServer: externalServer })
      const port = await bus.start()

      const response = await new Promise<http.IncomingMessage>((resolve) => {
        const req = http.request(
          {
            hostname: 'localhost',
            port,
            path: '/__devtools/send',
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
          },
          (res) => resolve(res),
        )
        req.write(
          JSON.stringify({ type: 'test-event', payload: { foo: 'bar' } }),
        )
        req.end()
      })

      expect(response.statusCode).toBe(200)
    })

    it('should leave requests alone that the external server already answered', async () => {
      const listener = vi.fn<(e: Event) => void>()
      externalServer.on('request', (_req, res) => {
        res.statusCode = 403
        res.end()
      })
      bus = new ServerEventBus({ httpServer: externalServer })
      const port = await bus.start()
      globalThis.__TANSTACK_EVENT_TARGET__!.addEventListener(
        'test-event',
        listener,
      )

      const response = await fetch(`http://localhost:${port}/__devtools/send`, {
        method: 'POST',
        body: JSON.stringify({ type: 'test-event', payload: {} }),
      })

      expect(response.status).toBe(403)
      expect(listener).not.toHaveBeenCalled()
    })

    it('should remove listeners from external server on stop() without closing it', async () => {
      bus = new ServerEventBus({ httpServer: externalServer })
      await bus.start()

      const listenerCountBefore = externalServer.listenerCount('request')
      expect(listenerCountBefore).toBeGreaterThan(0)

      bus.stop()

      // Wait a tick for cleanup
      await new Promise((resolve) => setTimeout(resolve, 50))

      // The external server should still be listening
      const addr = externalServer.address()
      expect(addr).not.toBeNull()

      // Our request listener should be removed
      const listenerCountAfter = externalServer.listenerCount('request')
      expect(listenerCountAfter).toBeLessThan(listenerCountBefore)
    })
  })

  describe.each(['standalone', 'external'])('access policy - %s', (mode) => {
    const allowed = 'http://localhost:5173'
    const refused = 'https://other.example'
    const event = JSON.stringify({ type: 'test-event', payload: 1 })
    let externalServer: http.Server | undefined
    let port: number
    let listener: ReturnType<typeof vi.fn<(event: Event) => void>>
    let warn: ReturnType<typeof vi.spyOn>

    const request = (
      path: string,
      method: string,
      headers: http.OutgoingHttpHeaders,
      body?: string,
    ) =>
      new Promise<http.IncomingMessage>((resolve, reject) => {
        http
          .request(
            { host: 'localhost', port, path, method, headers },
            (res) => {
              resolve(res)
              res.destroy()
            },
          )
          .on('error', reject)
          .end(body)
      })

    // Resolves with the status of the refusal, or after the event was sent
    const sendOverWebSocket = (origin?: string) =>
      new Promise<number | 'sent'>((resolve) => {
        const ws = new WebSocket(`ws://localhost:${port}/__devtools/ws`, {
          origin,
        })
        ws.on('unexpected-response', (_, res) => resolve(res.statusCode!))
        ws.on('open', () => {
          ws.send(event)
          ws.close()
        })
        ws.on('close', () => resolve('sent'))
        ws.on('error', () => {})
      })

    beforeEach(async () => {
      warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      externalServer = undefined
      if (mode === 'external') {
        externalServer = http.createServer()
        await new Promise<void>((resolve) => {
          externalServer!.listen(0, 'localhost', resolve)
        })
      }
      bus = new ServerEventBus({ port: 0, httpServer: externalServer })
      port = await bus.start()
      listener = vi.fn<(event: Event) => void>()
      globalThis.__TANSTACK_EVENT_TARGET__!.addEventListener(
        'test-event',
        listener,
      )
    })

    afterEach(() => {
      externalServer?.close()
      warn.mockRestore()
    })

    it('should accept events over a WebSocket only from allowed origins', async () => {
      await expect(sendOverWebSocket(refused)).resolves.toBe(403)
      expect(listener).not.toHaveBeenCalled()

      await expect(sendOverWebSocket(allowed)).resolves.toBe('sent')
      await expect(sendOverWebSocket()).resolves.toBe('sent')
      expect(listener).toHaveBeenCalledTimes(2)
    })

    it('should stream events only to allowed origins', async () => {
      const path = '/__devtools/sse'
      expect((await request(path, 'GET', { origin: refused })).statusCode).toBe(
        403,
      )

      const response = await request(path, 'GET', { origin: allowed })
      expect(response.statusCode).toBe(200)
      expect(response.headers['access-control-allow-origin']).toBe(allowed)
      expect(response.headers.vary).toBe('Origin')

      const withoutOrigin = await request(path, 'GET', {})
      expect(withoutOrigin.statusCode).toBe(200)
      expect(withoutOrigin.headers).not.toHaveProperty(
        'access-control-allow-origin',
      )
    })

    it('should accept posted events only from allowed origins', async () => {
      const path = '/__devtools/send'
      // Browsers send `text/plain` to another origin without asking first
      const headers = { origin: refused, 'content-type': 'text/plain' }
      expect((await request(path, 'POST', headers, event)).statusCode).toBe(403)
      expect(listener).not.toHaveBeenCalled()

      const response = await request(path, 'POST', { origin: allowed }, event)
      expect(response.statusCode).toBe(200)
      expect(response.headers['access-control-allow-origin']).toBe(allowed)
      await vi.waitFor(() => expect(listener).toHaveBeenCalledTimes(1))
    })

    it('should answer the preflight request only for allowed origins', async () => {
      const path = '/__devtools/send'
      const response = await request(path, 'OPTIONS', { origin: allowed })
      expect(response.statusCode).toBe(204)
      expect(response.headers).toMatchObject({
        'access-control-allow-origin': allowed,
        'access-control-allow-methods': 'POST',
        'access-control-allow-headers': 'Content-Type',
      })

      const other = await request(path, 'OPTIONS', { origin: refused })
      expect(other.statusCode).toBe(403)
      expect(other.headers).not.toHaveProperty('access-control-allow-origin')
    })

    it('should refuse a domain that points to this machine', async () => {
      const response = await request('/__devtools/sse', 'GET', {
        host: `other.example:${port}`,
      })
      expect(response.statusCode).toBe(403)
    })

    it('should warn once about a refused origin', async () => {
      await sendOverWebSocket(refused)
      await sendOverWebSocket(refused)
      expect(warn).toHaveBeenCalledTimes(1)
      expect(warn).toHaveBeenCalledWith(expect.stringContaining(refused))
    })

    it('should close the connection of a refused WebSocket', async () => {
      // `allowHalfOpen` keeps the client from closing the connection itself
      const client = connect({ host: 'localhost', port, allowHalfOpen: true })
      const server = externalServer ?? globalThis.__TANSTACK_DEVTOOLS_SERVER__!
      const [socket] = await onceEvent(server, 'connection')
      client.write(
        [
          'GET /__devtools/ws HTTP/1.1',
          `Host: localhost:${port}`,
          `Origin: ${refused}`,
          'Connection: Upgrade',
          'Upgrade: websocket',
          '\r\n',
        ].join('\r\n'),
      )

      const [response] = await onceEvent(client, 'data')
      expect(String(response)).toMatch(/^HTTP\/1\.1 403 /)
      await vi.waitFor(() => expect(socket.destroyed).toBe(true))
      client.destroy()
    })

    it('should use the settings of the bus that started last', async () => {
      const startWith = (config: ServerEventBusConfig) =>
        new ServerEventBus({
          port: 0,
          httpServer: externalServer,
          ...config,
        }).start()

      await expect(sendOverWebSocket(refused)).resolves.toBe(403)

      await expect(startWith({ allowedOrigins: [refused] })).resolves.toBe(port)
      await expect(sendOverWebSocket(refused)).resolves.toBe('sent')

      await startWith({ allowedHosts: ['other.example'] })
      await expect(sendOverWebSocket(refused)).resolves.toBe('sent')

      await startWith({})
      await expect(sendOverWebSocket(refused)).resolves.toBe(403)
    })

    it('should close the connections that new settings refuse', async () => {
      const startWith = (config: ServerEventBusConfig) =>
        new ServerEventBus({
          port: 0,
          httpServer: externalServer,
          ...config,
        }).start()
      const openWebSocket = async (origin: string) => {
        const ws = new WebSocket(`ws://localhost:${port}/__devtools/ws`, {
          origin,
        })
        await onceEvent(ws, 'open')
        return ws
      }
      const openStream = async (origin: string) => {
        const controller = new AbortController()
        const response = await fetch(
          `http://localhost:${port}/__devtools/sse`,
          {
            headers: { origin },
            signal: controller.signal,
          },
        )
        const onEnd = vi.fn<() => void>()
        response.text().then(onEnd, () => {})
        return { onEnd, abort: () => controller.abort() }
      }

      await startWith({ allowedOrigins: [refused] })
      const refusedSocket = await openWebSocket(refused)
      const allowedSocket = await openWebSocket(allowed)
      const refusedStream = await openStream(refused)
      const allowedStream = await openStream(allowed)
      const onClose = vi.fn<() => void>()
      refusedSocket.on('close', onClose)

      await startWith({ allowedOrigins: [refused], debug: false })
      await sendOverWebSocket(allowed)
      expect(onClose).not.toHaveBeenCalled()
      expect(refusedStream.onEnd).not.toHaveBeenCalled()

      listener.mockClear()
      await startWith({})
      refusedSocket.send(event)
      await vi.waitFor(() => {
        expect(onClose).toHaveBeenCalledTimes(1)
        expect(refusedStream.onEnd).toHaveBeenCalledTimes(1)
      })
      expect(listener).not.toHaveBeenCalled()
      expect(warn).toHaveBeenCalledWith(expect.stringContaining(refused))

      allowedSocket.send(event)
      await vi.waitFor(() => expect(listener).toHaveBeenCalledTimes(1))
      expect(allowedStream.onEnd).not.toHaveBeenCalled()
      allowedSocket.terminate()
      allowedStream.abort()
    })

    it('should send no more events to a stream that new settings refuse', async () => {
      const config = { port: 0, httpServer: externalServer }
      await new ServerEventBus({
        ...config,
        allowedOrigins: [refused],
      }).start()
      const { body } = await fetch(`http://localhost:${port}/__devtools/sse`, {
        headers: { origin: refused },
      })
      const write = vi.spyOn(http.ServerResponse.prototype, 'write')

      const started = new ServerEventBus(config).start()
      globalThis.__TANSTACK_EVENT_TARGET__!.dispatchEvent(
        new CustomEvent('tanstack-dispatch-event', {
          detail: { type: 'test-event' },
        }),
      )
      const writes = write.mock.calls.length
      write.mockRestore()
      await started

      expect(writes).toBe(0)
      await expect(new Response(body).text()).resolves.toBe('\n')
    })

    it('should ignore a posted event that new settings refuse before it is complete', async () => {
      const config = { port: 0, httpServer: externalServer }
      await new ServerEventBus({
        ...config,
        allowedOrigins: [refused],
      }).start()
      const post = async (origin: string) => {
        const req = http.request({
          host: 'localhost',
          port,
          path: '/__devtools/send',
          method: 'POST',
          headers: { origin },
        })
        req.write(event.slice(0, 5))
        // The answer comes before the rest of the body is sent
        const [res] = await onceEvent(req, 'response')
        return async () => {
          req.end(event.slice(5))
          res.resume()
          await onceEvent(res, 'close')
        }
      }
      const finishRefused = await post(refused)
      const finishAllowed = await post(allowed)
      await new ServerEventBus(config).start()

      await finishRefused()
      await finishAllowed()
      await vi.waitFor(() => expect(listener).toHaveBeenCalledTimes(1))
    })

    it('should close its WebSockets on stop()', async () => {
      const ws = new WebSocket(`ws://localhost:${port}/__devtools/ws`)
      await onceEvent(ws, 'open')
      const closed = onceEvent(ws, 'close')
      bus.stop()
      ws.send(event)
      await closed
      expect(listener).not.toHaveBeenCalled()
    })

    it('should stop warning after many refused origins', async () => {
      for (let i = 0; i < 120; i++) {
        const { statusCode } = await request('/__devtools/send', 'OPTIONS', {
          origin: `https://${i}.example`,
        })
        expect(statusCode).toBe(403)
      }
      expect(warn).toHaveBeenCalledTimes(100)
    })

    it('should not use the settings of a bus before it starts', async () => {
      new ServerEventBus({
        port: 0,
        httpServer: externalServer,
        allowedOrigins: [refused],
      })
      await expect(sendOverWebSocket(refused)).resolves.toBe(403)
    })

    it('should warn again after the settings changed', async () => {
      await sendOverWebSocket(refused)
      await new ServerEventBus({
        port: 0,
        httpServer: externalServer,
        allowedOrigins: ['https://typo.example'],
      }).start()
      await sendOverWebSocket(refused)
      expect(warn).toHaveBeenCalledTimes(2)
    })
  })

  describe('access policy - shared startup', () => {
    const origin = 'https://other.example'
    const preflight = async (port: number) => {
      const response = await fetch(`http://localhost:${port}/__devtools/send`, {
        method: 'OPTIONS',
        headers: { origin },
      })
      return response.status
    }

    beforeEach(() => {
      vi.spyOn(console, 'warn').mockImplementation(() => {})
    })

    afterEach(() => {
      vi.mocked(console.warn).mockRestore()
    })

    it('should use the settings of a bus that shares a server that is still starting', async () => {
      bus = new ServerEventBus({ port: 0 })
      const started = bus.start()
      const other = new ServerEventBus({ port: 0, allowedOrigins: [origin] })
      const port = await other.start()

      expect(port).toBe(await started)
      await expect(preflight(port)).resolves.toBe(204)
    })

    it('should use its own settings if the server it waits for fails', async () => {
      const failed = new ServerEventBus(unavailable)
      const failure = failed.start().catch(() => 'failed')
      bus = new ServerEventBus({ port: 0, allowedOrigins: [origin] })
      const port = await bus.start()

      await expect(failure).resolves.toBe('failed')
      await expect(preflight(port)).resolves.toBe(204)
    })

    it('should keep the settings of a newer bus when an earlier one retries', async () => {
      const failure = new ServerEventBus(unavailable).start()
      const newer = failure.catch(() => {
        bus = new ServerEventBus({ port: 0 })
        return bus.start()
      })
      const earlier = new ServerEventBus({
        port: 0,
        allowedOrigins: [origin],
      }).start()

      const port = await newer
      await expect(earlier).resolves.toBe(port)
      await expect(preflight(port)).resolves.toBe(403)
    })

    it('should use the settings of the last bus that retries', async () => {
      const failure = new ServerEventBus(unavailable)
        .start()
        .catch(() => 'failed')
      bus = new ServerEventBus({ port: 0 })
      const first = bus.start()
      const last = new ServerEventBus({
        port: 0,
        allowedOrigins: [origin],
      }).start()

      await expect(failure).resolves.toBe('failed')
      const port = await last
      await expect(first).resolves.toBe(port)
      await expect(preflight(port)).resolves.toBe(204)
    })

    it('should keep its settings when it starts again after stop()', async () => {
      bus = new ServerEventBus({ port: 0, allowedOrigins: [origin] })
      await bus.start()
      bus.stop()
      await expect(bus.start().then(preflight)).resolves.toBe(204)
    })
  })

  describe('stop()', () => {
    it('should close standalone server on stop', async () => {
      bus = new ServerEventBus({ port: 0 })
      await bus.start()
      expect(globalThis.__TANSTACK_DEVTOOLS_SERVER__).not.toBeNull()

      bus.stop()
      await new Promise((resolve) => setTimeout(resolve, 100))
    })

    it('should clear all connections on stop', async () => {
      bus = new ServerEventBus({ port: 0 })
      await bus.start()

      const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
      bus = new ServerEventBus({ port: 0, debug: true })
      await bus.start()
      bus.stop()

      expect(logSpy).toHaveBeenCalledWith(
        '🌴 [tanstack-devtools:server-bus] ',
        'Clearing all connections',
      )
      logSpy.mockRestore()
    })
  })
})
