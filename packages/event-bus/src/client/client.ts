import { parseWithBigInt, stringifyWithBigInt } from '../utils/json'

// Declare the global placeholders that get replaced by the Vite plugin at transform time
// Fall back to defaults when not using the Vite plugin or in non-transformed environments
declare const __TANSTACK_DEVTOOLS_PORT__: number | undefined
declare const __TANSTACK_DEVTOOLS_HOST__: string | undefined
declare const __TANSTACK_DEVTOOLS_PROTOCOL__: 'http' | 'https' | undefined

// With HTTPS the event bus shares the server of Vite with other tools that listen for upgrades. Some
// send every WebSocket to the app, and close those the app does not accept, unless the subprotocol
// starts with `vite`. Vite itself only takes `vite-hmr` and `vite-ping`.
const WEBSOCKET_PROTOCOL = 'vite-tanstack-devtools'

/**
 * Picks the port to use when none is passed to the {@link ClientEventBus}.
 * @param configPort - The port to fall back to.
 * @returns The port injected by the bundler plugin, or `configPort` if there is none.
 */
function getDefaultPort(configPort: number): number {
  if (typeof __TANSTACK_DEVTOOLS_PORT__ !== 'undefined')
    return __TANSTACK_DEVTOOLS_PORT__
  return configPort
}

/**
 * Picks the host to use when none is passed to the {@link ClientEventBus}.
 * @param configHost - The host to fall back to.
 * @returns The host injected by the bundler plugin, or `configHost` if there is none.
 */
function getDefaultHost(configHost: string): string {
  if (typeof __TANSTACK_DEVTOOLS_HOST__ !== 'undefined')
    return __TANSTACK_DEVTOOLS_HOST__
  return configHost
}

/**
 * Picks the protocol to use when none is passed to the {@link ClientEventBus}.
 * @param configProtocol - The protocol to fall back to.
 * @returns The protocol injected by the bundler plugin, or `configProtocol` if there is none.
 */
function getDefaultProtocol(
  configProtocol: 'http' | 'https',
): 'http' | 'https' {
  if (typeof __TANSTACK_DEVTOOLS_PROTOCOL__ !== 'undefined')
    return __TANSTACK_DEVTOOLS_PROTOCOL__
  return configProtocol
}

interface TanStackDevtoolsEvent<TEventName extends string, TPayload = any> {
  type: TEventName
  payload: TPayload
  pluginId?: string // Optional pluginId to filter events by plugin
}

/**
 * Options for {@link ClientEventBus}.
 */
export interface ClientEventBusConfig {
  /**
   * Set this to `true` to connect to the event bus of the dev server, so that events also travel
   * between the browser and the server.
   * @defaultValue false
   */
  connectToServerBus?: boolean

  /**
   * Set this to `true` to log connections and events to the console.
   * @defaultValue false
   */
  debug?: boolean

  /**
   * The port of the server event bus. If omitted, the port injected by the bundler plugin is used, if
   * there is one.
   * @defaultValue 4206
   */
  port?: number

  /**
   * The host of the server event bus. If omitted, the host injected by the bundler plugin is used, if
   * there is one.
   * @defaultValue 'localhost'
   */
  host?: string

  /**
   * The protocol of the server event bus. Set this to `'https'` when the dev server uses HTTPS. If
   * omitted, the protocol injected by the bundler plugin is used, if there is one.
   * @defaultValue 'http'
   */
  protocol?: 'http' | 'https'
}

/**
 * The `ClientEventBus` delivers the events emitted by each `EventClient` in the page to the listeners
 * in the same page, to other tabs through a `BroadcastChannel`, and, with `connectToServerBus`, to the
 * dev server.
 * @example
 * ```ts
 * const bus = new ClientEventBus({ connectToServerBus: true })
 * bus.start()
 * ```
 */
export class ClientEventBus {
  #port: number
  #host: string
  #protocol: 'http' | 'https'
  #socket: WebSocket | null
  #eventSource: EventSource | null
  #eventTarget: EventTarget
  #debug: boolean
  #connectToServerBus: boolean
  #broadcastChannel: BroadcastChannel | null
  // Events emitted while the WebSocket is still establishing its connection.
  // They are buffered here and flushed once the socket opens so early events
  // (e.g. the marketplace's `mounted` request) are never silently dropped.
  #pendingServerEvents: Array<string> = []
  #dispatcher = (e: Event) => {
    const event = (e as CustomEvent).detail
    this.emitToServer(event)
    this.emitToClients(event)
  }
  #connectFunction = () => {
    this.debugLog(
      'Connection request made to event-bus, replying back with success',
    )
    this.#eventTarget.dispatchEvent(new CustomEvent('tanstack-connect-success'))
  }
  constructor({
    port = getDefaultPort(4206),
    host = getDefaultHost('localhost'),
    protocol = getDefaultProtocol('http'),
    debug = false,
    connectToServerBus = false,
  }: ClientEventBusConfig = {}) {
    this.#debug = debug
    this.#broadcastChannel = new BroadcastChannel('tanstack-devtools')
    this.#eventSource = null
    this.#port = port
    this.#host = host
    this.#protocol = protocol
    this.#socket = null
    this.#connectToServerBus = connectToServerBus
    this.#eventTarget = this.getGlobalTarget()
    this.#broadcastChannel.onmessage = (e) => {
      this.emitToClients(parseWithBigInt(e.data), true)
    }
    this.debugLog('Initializing client event bus')
  }

  private emitToClients(
    event: TanStackDevtoolsEvent<string>,
    fromBroadcastChannel = false,
  ) {
    this.debugLog('Emitting event from client bus', event)
    const specificEvent = new CustomEvent(event.type, { detail: event })
    this.debugLog('Emitting event to specific client listeners', event)
    this.#eventTarget.dispatchEvent(specificEvent)
    const globalEvent = new CustomEvent('tanstack-devtools-global', {
      detail: event,
    })
    // We only emit the events if they didn't come from the broadcast channel
    // otherwise it would infinitely send events between
    if (!fromBroadcastChannel) {
      this.#broadcastChannel?.postMessage(stringifyWithBigInt(event))
    }
    this.debugLog('Emitting event to global client listeners', event)
    this.#eventTarget.dispatchEvent(globalEvent)
  }

  private flushPendingServerEvents() {
    if (!this.#socket || this.#socket.readyState !== WebSocket.OPEN) {
      return
    }
    const pending = this.#pendingServerEvents
    this.#pendingServerEvents = []
    for (const json of pending) {
      this.debugLog('Flushing queued event to server via WS')
      this.#socket.send(json)
    }
  }

  private emitToServer(event: TanStackDevtoolsEvent<string, any>) {
    const json = stringifyWithBigInt(event)
    // try to emit it to the event bus first
    if (this.#socket) {
      if (this.#socket.readyState === WebSocket.OPEN) {
        this.debugLog('Emitting event to server via WS', event)
        this.#socket.send(json)
      } else if (this.#socket.readyState === WebSocket.CONNECTING) {
        // The socket handshake is still in flight. Buffer the event instead of
        // dropping it; it will be sent once the connection opens.
        this.debugLog('WebSocket still connecting, queueing event', event)
        this.#pendingServerEvents.push(json)
      }
      // CLOSING/CLOSED sockets cannot deliver; the event is dropped.
      return
    }
    // try to emit to SSE if WebSocket is not available (this will only happen on the client side)
    if (this.#eventSource) {
      this.debugLog('Emitting event to server via SSE', event)

      fetch(`${this.#protocol}://${this.#host}:${this.#port}/__devtools/send`, {
        method: 'POST',
        // Browsers ask before they send JSON to another origin, and with HTTPS
        // the CORS settings of Vite answer that instead of the event bus
        headers: { 'Content-Type': 'text/plain' },
        body: json,
      }).catch(() => {})
    }
  }
  /**
   * Starts relaying events dispatched on `window` and answering the connection requests of event
   * clients. Also connects to the dev server if `connectToServerBus` is set, using a WebSocket, or
   * server-sent events if creating the WebSocket throws. Does nothing when there is no `window`.
   */
  start() {
    this.debugLog('Starting client event bus')
    if (typeof window === 'undefined') {
      return
    }
    if (this.#connectToServerBus) {
      this.connect()
    }
    this.#eventTarget = window
    this.#eventTarget.addEventListener(
      'tanstack-dispatch-event',
      this.#dispatcher,
    )
    this.#eventTarget.addEventListener(
      'tanstack-connect',
      this.#connectFunction,
    )
  }
  /**
   * Stops relaying events dispatched on `window` and closes the connection to the dev server. Events
   * still waiting for that connection to open are dropped.
   */
  stop() {
    this.debugLog('Stopping client event bus')
    if (typeof window === 'undefined') {
      return
    }
    this.#eventTarget.removeEventListener(
      'tanstack-dispatch-event',
      this.#dispatcher,
    )
    this.#eventTarget.removeEventListener(
      'tanstack-connect',
      this.#connectFunction,
    )
    this.#eventSource?.close()
    this.#socket?.close()
    this.#socket = null
    this.#eventSource = null
    this.#pendingServerEvents = []
  }
  private getGlobalTarget() {
    if (typeof window !== 'undefined') {
      return window
    }

    return new EventTarget()
  }
  private debugLog(...messages: Array<any>) {
    if (this.#debug) {
      console.log('🌴 [tanstack-devtools:client-bus]', ...messages)
    }
  }
  private connectSSE() {
    this.debugLog('Connecting to SSE server')
    this.#eventSource = new EventSource(
      `${this.#protocol}://${this.#host}:${this.#port}/__devtools/sse`,
    )
    this.#eventSource.onmessage = (e) => {
      this.debugLog('Received message from SSE server', e.data)
      this.handleEventReceived(e.data)
    }
  }

  private connectWebSocket() {
    this.debugLog('Connecting to WebSocket server')

    const wsProtocol = this.#protocol === 'https' ? 'wss' : 'ws'
    this.#socket = new WebSocket(
      `${wsProtocol}://${this.#host}:${this.#port}/__devtools/ws`,
      WEBSOCKET_PROTOCOL,
    )
    this.#socket.onopen = () => {
      this.debugLog('WebSocket connection opened')
      this.flushPendingServerEvents()
    }
    this.#socket.onmessage = (e) => {
      this.debugLog('Received message from server', e.data)
      this.handleEventReceived(e.data)
    }
    this.#socket.onclose = () => {
      this.debugLog('WebSocket connection closed')
      this.#socket = null
      // Drop any still-queued events — there is no open socket to deliver them.
      this.#pendingServerEvents = []
    }
    this.#socket.onerror = () => {
      this.debugLog('WebSocket connection error')
    }
  }

  private connect() {
    try {
      this.connectWebSocket()
    } catch {
      // Do not try to connect if we're on the server side
      if (typeof window === 'undefined') return
      this.connectSSE()
    }
  }

  private handleEventReceived(data: string) {
    try {
      const event = parseWithBigInt(data) as TanStackDevtoolsEvent<string, any>
      this.emitToClients(event)
    } catch {}
  }
}
