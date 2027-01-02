import http from 'node:http'
import { WebSocket, WebSocketServer } from 'ws'
import { parseWithBigInt, stringifyWithBigInt } from '../utils/json'
import { checkAccess } from './access-policy'
import type { Duplex } from 'node:stream'
import type { AccessPolicy } from './access-policy'

// Shared types

/**
 * The envelope every event travels in, both within a page and between the browser and the dev server.
 * @template TEventName - The type of the name the event is dispatched under.
 * @template TPayload - The type of the data sent with the event.
 */
export interface TanStackDevtoolsEvent<
  TEventName extends string,
  TPayload = any,
> {
  /**
   * The name the event is dispatched under. Events created by an `EventClient` use `pluginId:eventSuffix`.
   */
  type: TEventName
  /**
   * The data sent with the event. It is serialized to JSON to reach other tabs and the dev server, so
   * only JSON values and `bigint` arrive there intact.
   */
  payload: TPayload
  /**
   * The ID of the plugin that emitted the event, used to filter events by plugin.
   */
  pluginId?: string
}
// Used so no new server starts up when HMR happens
declare global {
  var __TANSTACK_DEVTOOLS_SERVER__: http.Server | null

  var __TANSTACK_DEVTOOLS_WSS_SERVER__: WebSocketServer | null

  // The external servers an event bus is attached to
  var __TANSTACK_DEVTOOLS_ATTACHED_SERVERS__: WeakSet<object> | undefined

  // The settings each server checks requests with, of the event bus that started last on it
  var __TANSTACK_DEVTOOLS_SERVER_ACCESS__:
    | WeakMap<
        object,
        ServerAccess & { connections: Set<Connection>; startOrder: number }
      >
    | undefined

  var __TANSTACK_EVENT_TARGET__: EventTarget | null
}

interface ServerAccess {
  policy: AccessPolicy
  // The refused hosts and origins that were already warned about
  refusals: Set<string>
}

// An open WebSocket or event stream
interface Connection {
  req: http.IncomingMessage
  close: () => void
}

// A client can send any number of different names, so only this many are remembered and warned about
const MAX_REFUSALS = 100

// Several event buses can share the event target, for example while Vite restarts, but the listeners
// on it must receive each event only once.
const deliveredEvents = new WeakSet<Event>()

// How the start of each standalone server went, for the buses that take the server over
const startups = new WeakMap<http.Server, Promise<number>>()

// Counts the calls of `start`, to tell which bus started last when one has to try again
let startCount = 0

/**
 * A minimal server interface that both `http.Server` and `http2.Http2SecureServer` satisfy.
 * Used so the event bus can piggyback on any compatible server without depending on http2 types directly.
 */
export interface HttpServerLike {
  /**
   * Adds a listener. The event bus listens to `request`, `upgrade` and `close`.
   */
  on: (event: string, listener: (...args: Array<any>) => void) => this
  /**
   * Removes a listener added with `on`. Called when the event bus stops.
   */
  removeListener: (
    event: string,
    listener: (...args: Array<any>) => void,
  ) => this
  /**
   * Returns the address the server is bound to, or `null` if it is not listening yet. The event bus
   * reads its port from here.
   */
  address: () => ReturnType<http.Server['address']>
}

/**
 * Options for {@link ServerEventBus}.
 */
export interface ServerEventBusConfig {
  /**
   * The port to listen on. If it is already in use, the operating system assigns a free one instead.
   * Ignored when attached to an `httpServer` that is already listening.
   * @defaultValue 4206
   */
  port?: number | undefined
  /**
   * The host to listen on. Ignored when `httpServer` is set.
   * @defaultValue 'localhost'
   */
  host?: string | undefined
  /**
   * Set this to `true` to log connections and events to the console.
   * @defaultValue false
   */
  debug?: boolean | undefined
  /**
   * An external HTTP server to attach to instead of creating a standalone one.
   * When provided, the event bus will add its SSE/POST/WS handlers to this server
   * instead of creating and listening on its own server.
   * The event bus stops when this server closes.
   * Useful for piggybacking on Vite's HTTPS-enabled server.
   */
  httpServer?: HttpServerLike | undefined
  /**
   * The host names that may use the event bus in addition to localhost, IP addresses of this machine
   * and `host`. None by default. Applies to the `Host` and `Origin` headers of a request. A name that
   * starts with `.` also allows its subdomains. `true` allows every `Host`, which lets any website
   * read events through DNS rebinding, but it does not allow more origins.
   * The bundler plugins add the `allowedHosts` of the dev server, and the Rspack plugin also adds the
   * host of `client.webSocketURL`.
   */
  allowedHosts?: Array<string> | true | undefined
  /**
   * The origins of other pages that may use the event bus, such as `https://my-app.test`. None by
   * default. Pages on an allowed host need no entry. An allowed page can install packages and change
   * source files through the bundler plugins, so only add origins you trust. Requests without an
   * `Origin` header, such as those of Node.js clients, are not affected.
   * The Vite plugin adds the origins listed in `server.cors.origin`.
   */
  allowedOrigins?: Array<string | RegExp> | undefined
}

/**
 * Answers an upgrade request without opening a WebSocket, and closes its connection.
 * @param socket - The connection of the request.
 * @param status - The status code of the answer.
 */
function refuseUpgrade(socket: Duplex, status: 403 | 404) {
  const close = () => socket.destroy()
  socket.on('error', close)
  socket.once('finish', close)
  socket.end(
    `HTTP/1.1 ${status} ${http.STATUS_CODES[status]}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`,
  )
}

/**
 * The `ServerEventBus` connects the devtools in the browser to code running in the dev server. Events
 * emitted on the server reach the listeners on the server and every connected browser, over WebSocket
 * or server-sent events. Events received from a browser only reach the listeners on the server.
 *
 * Server listeners share one `EventTarget`, stored on `globalThis.__TANSTACK_EVENT_TARGET__`, which
 * is where an `EventClient` running on the server finds the bus.
 * @example
 * ```ts
 * const bus = new ServerEventBus({ port: 4206 })
 * const port = await bus.start()
 * ```
 */
export class ServerEventBus {
  #eventTarget: EventTarget
  #clients = new Set<WebSocket>()
  #sseClients = new Set<http.ServerResponse>()
  #server: http.Server | null = null
  #wssServer: WebSocketServer | null = null
  #port: number
  #host: string
  #debug: boolean
  #access: ServerAccess
  #startOrder = 0
  #externalServer: HttpServerLike | null = null
  #externalRequestHandler:
    | ((req: http.IncomingMessage, res: http.ServerResponse) => void)
    | null = null
  #externalUpgradeHandler:
    | ((req: http.IncomingMessage, socket: Duplex, head: Buffer) => void)
    | null = null
  #dispatcher = (e: Event) => {
    const event = (e as CustomEvent).detail
    this.debugLog('Dispatching event from dispatcher, forwarding', event)
    this.emitEventToClients(event)
    if (!deliveredEvents.has(e)) {
      deliveredEvents.add(e)
      this.emitToServer(event)
    }
  }
  #externalCloseHandler = () => this.stop()
  #connectFunction = () => {
    this.debugLog(
      'Connection request made to event-bus, replying back with success',
    )
    this.announce()
  }
  constructor({
    port = 4206,
    host = 'localhost',
    debug = false,
    httpServer,
    allowedHosts = [],
    allowedOrigins = [],
  }: ServerEventBusConfig = {}) {
    this.#port = port
    this.#host = host
    this.#access = {
      policy: { host, allowedHosts, allowedOrigins },
      refusals: new Set(),
    }
    this.#eventTarget =
      globalThis.__TANSTACK_EVENT_TARGET__ ?? new EventTarget()
    // we want to set the global event target only once so that we can emit/listen to events on the server
    if (!globalThis.__TANSTACK_EVENT_TARGET__) {
      globalThis.__TANSTACK_EVENT_TARGET__ = this.#eventTarget
    }
    this.#externalServer = httpServer ?? null
    // An external server needs its own handlers, so only a standalone server is reused
    if (!this.#externalServer) {
      this.#server = globalThis.__TANSTACK_DEVTOOLS_SERVER__ ?? null
      this.#wssServer = globalThis.__TANSTACK_DEVTOOLS_WSS_SERVER__ ?? null
    }
    this.#debug = debug
    this.debugLog('Initializing server event bus')
  }

  private debugLog(...args: Array<any>) {
    if (this.#debug) {
      console.log('🌴 [tanstack-devtools:server-bus] ', ...args)
    }
  }

  private emitToServer(event: TanStackDevtoolsEvent<string>) {
    this.debugLog('Emitting event to specific server listeners', event)
    this.#eventTarget.dispatchEvent(
      new CustomEvent(event.type, { detail: event }),
    )
    this.debugLog('Emitting event to global server listeners', event)
    this.#eventTarget.dispatchEvent(
      new CustomEvent('tanstack-devtools-global', { detail: event }),
    )
  }

  private emitEventToClients(event: TanStackDevtoolsEvent<string>) {
    this.debugLog('Emitting event to clients', event)
    const json = stringifyWithBigInt(event)

    for (const client of this.#clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(json)
      }
    }
    for (const res of this.#sseClients) {
      res.write(`data: ${json}\n\n`)
    }
  }

  // Connects the event clients that asked for a bus before this one was running
  private announce() {
    this.#eventTarget.dispatchEvent(new CustomEvent('tanstack-connect-success'))
  }

  /**
   * Makes a server check requests with the settings of this bus. The handlers of a server can belong
   * to an earlier bus, as a restart of the dev server reuses the server but may change the settings.
   * Closes the open connections that these settings refuse.
   * @param server - The standalone or external server.
   */
  private applyAccess(server: object) {
    const access = (globalThis.__TANSTACK_DEVTOOLS_SERVER_ACCESS__ ??=
      new WeakMap())
    const connections = access.get(server)?.connections ?? new Set()
    access.set(server, {
      ...this.#access,
      connections,
      startOrder: this.#startOrder,
    })
    for (const { req, close } of connections) {
      if (!this.isAllowed(server, req)) {
        close()
      }
    }
  }

  /**
   * Remembers an open connection, so that {@link applyAccess} can close it.
   * @param server - The server that got the request.
   * @param req - The request that opened the connection.
   * @param stream - The connection. It is forgotten once it closes.
   * @param close - Closes the connection.
   */
  private trackConnection(
    server: object,
    req: http.IncomingMessage,
    stream: WebSocket | http.ServerResponse,
    close: () => void,
  ) {
    const connections =
      globalThis.__TANSTACK_DEVTOOLS_SERVER_ACCESS__?.get(server)?.connections
    const connection = { req, close }
    connections?.add(connection)
    stream.once('close', () => connections?.delete(connection))
  }

  /**
   * Checks a request against the access policy, and warns once about each refused host or origin, up
   * to a limit.
   * @param server - The server that got the request.
   * @param req - The request, also one for an upgrade to a WebSocket.
   * @returns Whether to handle the request.
   */
  private isAllowed(server: object, req: http.IncomingMessage) {
    const { policy, refusals } =
      globalThis.__TANSTACK_DEVTOOLS_SERVER_ACCESS__?.get(server) ??
      this.#access
    const refused = checkAccess(req, policy)
    if (
      refused !== null &&
      refusals.size < MAX_REFUSALS &&
      !refusals.has(refused)
    ) {
      refusals.add(refused)
      console.warn(
        `[@tanstack/devtools-event-bus] Refused a request with ${JSON.stringify(refused)}. If you trust it, add it to 'allowedHosts' or 'allowedOrigins' in 'eventBusConfig'.`,
      )
    }
    return refused === null
  }

  /**
   * Answers a request for server-sent events or to send an event.
   * @param server - The server that got the request.
   * @param req - The incoming request. Its body is read if it sends an event.
   * @param res - Where the answer goes. An event stream keeps it open.
   * @returns `false` if the request is not for the event bus. It is left unanswered then.
   */
  private handleRequest(
    server: object,
    req: http.IncomingMessage,
    res: http.ServerResponse,
  ) {
    const isSSE = req.url === '/__devtools/sse'
    const isSend =
      req.url === '/__devtools/send' &&
      (req.method === 'POST' || req.method === 'OPTIONS')
    if (!isSSE && !isSend) {
      return false
    }

    if (!this.isAllowed(server, req)) {
      res.writeHead(403).end()
      return true
    }

    const corsHeaders: http.OutgoingHttpHeaders = { Vary: 'Origin' }
    if (req.headers.origin) {
      corsHeaders['Access-Control-Allow-Origin'] = req.headers.origin
    }

    if (isSSE) {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
        ...corsHeaders,
      })
      res.write('\n')
      this.debugLog('New SSE client connected')
      this.#sseClients.add(res)
      req.on('close', () => this.#sseClients.delete(res))
      this.trackConnection(server, req, res, () => {
        // A stream that has ended takes no more events
        this.#sseClients.delete(res)
        res.end()
      })
      return true
    }

    // Browsers ask before they send JSON to another origin, and the port makes it another one
    if (req.method === 'OPTIONS') {
      res
        .writeHead(204, {
          ...corsHeaders,
          'Access-Control-Allow-Methods': 'POST',
          'Access-Control-Allow-Headers': 'Content-Type',
        })
        .end()
      return true
    }

    let body = ''
    req.on('data', (chunk) => (body += chunk))
    req.on('end', () => {
      // The settings may have changed since the request started
      if (!this.isAllowed(server, req)) return
      try {
        const msg = parseWithBigInt(body)
        this.debugLog('Received event from client', msg)
        this.emitToServer(msg)
      } catch {}
    })
    res.writeHead(200, corsHeaders).end()
    return true
  }

  /**
   * Opens a WebSocket for an upgrade request, or refuses it.
   * @param server - The server that got the request.
   * @param wss - The server that gets the connection.
   * @param req - The upgrade request.
   * @param socket - The connection of the request.
   * @param head - The first bytes sent after the request.
   * @returns `false` if the request is not for the event bus. It is left unanswered then.
   */
  private handleUpgrade(
    server: object,
    wss: WebSocketServer,
    req: http.IncomingMessage,
    socket: Duplex,
    head: Buffer,
  ) {
    if (req.url !== '/__devtools/ws') {
      return false
    }
    if (!this.isAllowed(server, req)) {
      refuseUpgrade(socket, 403)
      return true
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      this.debugLog('WebSocket connection established')
      // `close` would still deliver messages until the client answers
      this.trackConnection(server, req, ws, () => ws.terminate())
      wss.emit('connection', ws, req)
    })
    return true
  }

  private createSSEServer() {
    if (this.#server) {
      return this.#server
    }
    const server = http.createServer((req, res) => {
      if (!this.handleRequest(server, req, res)) {
        res.statusCode = 404
        res.end()
      }
    })
    this.applyAccess(server)
    globalThis.__TANSTACK_DEVTOOLS_SERVER__ = server
    this.#server = server
    return server
  }

  private createWebSocketServer() {
    if (this.#wssServer) {
      return this.#wssServer
    }

    const wss = new WebSocketServer({ noServer: true })
    this.#wssServer = wss
    if (!this.#externalServer) {
      globalThis.__TANSTACK_DEVTOOLS_WSS_SERVER__ = wss
    }
    return wss
  }

  private readPort(server: HttpServerLike | null) {
    const address = server?.address()
    if (typeof address === 'object' && address) {
      this.#port = address.port
    }
  }

  private handleNewConnection(wss: WebSocketServer) {
    wss.on('connection', (ws: WebSocket) => {
      this.debugLog('New WebSocket client connected')
      this.#clients.add(ws)
      ws.on('close', () => {
        this.debugLog('WebSocket client disconnected')
        this.#clients.delete(ws)
      })
      ws.on('message', (msg) => {
        this.debugLog('Received message from WebSocket client', msg.toString())
        const data = parseWithBigInt(msg.toString())
        this.emitToServer(data)
      })
    })
  }

  /**
   * Starts accepting connections, either on a server of its own or on the configured `httpServer`.
   * Does nothing unless `NODE_ENV` is `development`. It also starts nothing if an earlier event bus
   * left a server of its own on `globalThis` or is attached to the same `httpServer`, so that hot
   * reloads do not start another. If a server on `globalThis` is still starting, this waits for it and
   * starts another one only if it fails. A server that is reused checks requests with the `host`,
   * `allowedHosts` and `allowedOrigins` of the bus that started last, and closes the open connections
   * they refuse.
   * @returns The port in use, including that of a server started earlier, or the configured port if
   * no server is listening. The two differ if the configured port was taken, for example.
   * @throws {Error} If the server cannot listen for a reason other than a port in use, such as an unknown
   * host, or if the bus is stopped before it listens. Nothing is left running then, so a later `start`
   * tries again.
   * @example
   * ```ts
   * const bus = new ServerEventBus()
   *
   * const port = await bus.start()
   * ```
   */
  start(): Promise<number> {
    this.#startOrder = ++startCount
    const existing = this.#server ?? this.#externalServer
    if (existing && process.env.NODE_ENV === 'development') {
      this.applyAccess(existing)
    }
    return this.startServer()
  }

  /**
   * Does the work of {@link start} once the settings of this bus apply to a server that is reused.
   * @returns The port in use, as {@link start} does.
   */
  private startServer(): Promise<number> {
    const pending = this.#server
    const startup = pending && startups.get(pending)
    if (startup) {
      return startup.then(
        (port) => (this.#port = port),
        (err) => {
          // This bus was stopped, or is the one that failed
          if (this.#server !== pending) {
            throw err
          }
          // The server never came up, so take over a newer one or start one
          this.#server = globalThis.__TANSTACK_DEVTOOLS_SERVER__ ?? null
          this.#wssServer = globalThis.__TANSTACK_DEVTOOLS_WSS_SERVER__ ?? null
          const newer = this.#server
          const access =
            newer && globalThis.__TANSTACK_DEVTOOLS_SERVER_ACCESS__?.get(newer)
          // The bus that started the newer server may have been started after this one
          if (newer && (!access || access.startOrder < this.#startOrder)) {
            this.applyAccess(newer)
          }
          return this.startServer()
        },
      )
    }

    const started = new Promise<number>((resolve, reject) => {
      if (process.env.NODE_ENV !== 'development') {
        resolve(this.#port)
        return
      }
      if (this.#server || this.#wssServer) {
        // console.warn('Server is already running')
        this.readPort(this.#server ?? this.#externalServer)
        resolve(this.#port)
        return
      }

      const attachedServers =
        (globalThis.__TANSTACK_DEVTOOLS_ATTACHED_SERVERS__ ??= new WeakSet())
      if (this.#externalServer && attachedServers.has(this.#externalServer)) {
        this.readPort(this.#externalServer)
        resolve(this.#port)
        return
      }

      this.#eventTarget.addEventListener(
        'tanstack-dispatch-event',
        this.#dispatcher,
      )
      this.#eventTarget.addEventListener(
        'tanstack-connect',
        this.#connectFunction,
      )

      // When an external server is provided (e.g. Vite's HTTPS server),
      // piggyback on it instead of creating a standalone server.
      const externalServer = this.#externalServer
      if (externalServer) {
        this.debugLog('Piggybacking on external HTTP server')
        const wss = this.createWebSocketServer()
        this.handleNewConnection(wss)

        // Add request handler for SSE and POST endpoints
        this.#externalRequestHandler = (
          req: http.IncomingMessage,
          res: http.ServerResponse,
        ) => {
          // Another listener of the server already answered, for example to
          // refuse the request. Answering again would throw and end the process.
          if (!res.headersSent) {
            this.handleRequest(externalServer, req, res)
          }
        }

        // Add upgrade handler for WebSocket
        this.#externalUpgradeHandler = (
          req: http.IncomingMessage,
          socket: Duplex,
          head: Buffer,
        ) => this.handleUpgrade(externalServer, wss, req, socket, head)

        externalServer.on('request', this.#externalRequestHandler)
        externalServer.on('upgrade', this.#externalUpgradeHandler)
        externalServer.on('close', this.#externalCloseHandler)
        attachedServers.add(externalServer)

        this.readPort(externalServer)
        this.debugLog(`Attached to external server on port ${this.#port}`)
        this.announce()
        resolve(this.#port)
        return
      }

      // Standalone mode: create our own HTTP + WebSocket server
      this.debugLog('Starting server event bus')
      const server = this.createSSEServer()
      const wss = this.createWebSocketServer()

      this.handleNewConnection(wss)

      // Handle connection upgrade for WebSocket
      server.on('upgrade', (req, socket, head) => {
        if (!this.handleUpgrade(server, wss, req, socket, head)) {
          refuseUpgrade(socket, 404)
        }
      })

      // Leaves no global server behind, as later buses would take it for a running one
      const clearGlobals = () => {
        if (globalThis.__TANSTACK_DEVTOOLS_SERVER__ === server) {
          globalThis.__TANSTACK_DEVTOOLS_SERVER__ = null
        }
        if (globalThis.__TANSTACK_DEVTOOLS_WSS_SERVER__ === wss) {
          globalThis.__TANSTACK_DEVTOOLS_WSS_SERVER__ = null
        }
      }

      // Only `stop` closes the server before it listens. The bus may have been started again since,
      // so this must not stop it.
      const onEarlyClose = () => {
        clearGlobals()
        reject(new Error('The event bus was stopped before it was listening'))
      }
      server.once('close', onEarlyClose)

      const fail = (err: unknown) => {
        server.removeListener('close', onEarlyClose)
        this.stop()
        clearGlobals()
        reject(err)
      }

      const tryListen = (port: number) => {
        try {
          server.listen(port, this.#host, () => {
            server.removeListener('close', onEarlyClose)
            this.readPort(server)
            this.debugLog(`Listening on http://${this.#host}:${this.#port}`)
            this.announce()
            resolve(this.#port)
          })
        } catch (err) {
          // `listen` throws instead of emitting `error` if the port is out of range
          fail(err)
        }
      }

      // Handle EADDRINUSE by retrying with port 0 (OS-assigned)
      server.on('error', (err: NodeJS.ErrnoException) => {
        // A server that is already listening keeps running
        if (server.listening) {
          this.debugLog('Server error', err)
          return
        }
        if (err.code === 'EADDRINUSE') {
          this.debugLog(
            `Port ${this.#port} is in use, trying OS-assigned port...`,
          )
          // Use port 0 to let OS assign an available port
          tryListen(0)
          return
        }
        fail(err)
      })

      tryListen(this.#port)
    })
    if (this.#server) {
      startups.set(this.#server, started)
    }
    return started
  }

  /**
   * The port the server is listening on, or the configured port before `start` has resolved. The two
   * may differ if the configured port was in use.
   * @returns The current port, starting out as the `port` option.
   */
  get port(): number {
    return this.#port
  }

  /**
   * Closes the connections of browsers and stops accepting new ones. A server created by the event bus
   * is closed, while an external `httpServer` keeps running and only loses the handlers added to it.
   */
  stop() {
    // Only close the server if we own it (standalone mode)
    if (!this.#externalServer) {
      this.#server?.close(() => {
        this.debugLog('Server stopped')
      })
    } else {
      // Remove our listeners from the external server without closing it
      if (this.#externalRequestHandler) {
        this.#externalServer.removeListener(
          'request',
          this.#externalRequestHandler,
        )
        this.#externalRequestHandler = null
      }
      if (this.#externalUpgradeHandler) {
        this.#externalServer.removeListener(
          'upgrade',
          this.#externalUpgradeHandler,
        )
        this.#externalUpgradeHandler = null
        this.#externalServer.removeListener('close', this.#externalCloseHandler)
        globalThis.__TANSTACK_DEVTOOLS_ATTACHED_SERVERS__?.delete(
          this.#externalServer,
        )
      }
      this.debugLog('Detached from external server')
    }
    this.#wssServer?.close(() => {
      this.debugLog('WebSocket server stopped')
    })
    this.debugLog('Clearing all connections')
    this.#clients.forEach((ws) => ws.terminate())
    this.#clients.clear()
    this.#sseClients.forEach((res) => res.end())
    this.#sseClients.clear()
    this.debugLog('Cleared all WS/SSE connections')
    this.#server = null
    this.#wssServer = null
    this.#externalServer = null
    this.#eventTarget.removeEventListener(
      'tanstack-dispatch-event',
      this.#dispatcher,
    )
    this.#eventTarget.removeEventListener(
      'tanstack-connect',
      this.#connectFunction,
    )
    this.debugLog('[tanstack-devtools] All connections cleared')
  }
}
