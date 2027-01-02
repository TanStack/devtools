import type { AllDevtoolsEvents, TanStackDevtoolsEvent } from './types'

declare global {
  var __TANSTACK_EVENT_TARGET__: EventTarget | null
}

/**
 * An `EventClient` emits and listens to the devtools events of a plugin. Its event map types the
 * payload of each event suffix, and the plugin ID is put in front of the suffix, so that plugins do
 * not clash.
 *
 * The first `emit` starts connecting to the event bus: it tries up to five times, waiting
 * `reconnectEveryMs` between attempts. Events emitted meanwhile are queued and sent once connected. If
 * no bus answers, neither they nor any later events reach it. Listeners added with `withEventTarget`
 * still receive the events this client emits.
 * @example
 * ```ts
 * type CounterEvents = {
 *   'count-changed': { count: number }
 * }
 *
 * const client = new EventClient<CounterEvents>({ pluginId: 'counter' })
 *
 * const cleanup = client.on('count-changed', (event) => {
 *   console.log(event.payload.count)
 * })
 *
 * client.emit('count-changed', { count: 1 })
 * ```
 */
export class EventClient<TEventMap extends Record<string, any>> {
  #enabled = true
  #pluginId: string
  #eventTarget: () => EventTarget
  #debug: boolean
  #queuedEvents: Array<TanStackDevtoolsEvent<string, any>>
  #connected: boolean
  #connectIntervalId: number | null
  #connectEveryMs: number
  #retryCount = 0
  #maxRetries = 5
  #connecting = false
  #failedToConnect = false
  #internalEventTarget: EventTarget | null = null
  #fallbackEventTarget: EventTarget | null = null

  #onConnected = () => {
    this.debugLog('Connected to event bus')
    this.#connected = true
    this.#connecting = false
    this.debugLog('Emitting queued events', this.#queuedEvents)
    this.#queuedEvents.forEach((event) => this.emitEventToBus(event))
    this.#queuedEvents = []
    this.stopConnectLoop()
    this.#eventTarget().removeEventListener(
      'tanstack-connect-success',
      this.#onConnected,
    )
  }

  // fired off right away and then at intervals
  #retryConnection = () => {
    if (this.#retryCount < this.#maxRetries) {
      this.#retryCount++
      this.dispatchCustomEvent('tanstack-connect', {})

      return
    }
    this.#eventTarget().removeEventListener(
      'tanstack-connect',
      this.#retryConnection,
    )
    this.#failedToConnect = true
    this.debugLog('Max retries reached, giving up on connection')
    this.stopConnectLoop()
  }

  // This is run to register connection handlers on first emit attempt
  #connectFunction = () => {
    if (this.#connecting) return
    this.#connecting = true
    this.#eventTarget().addEventListener(
      'tanstack-connect-success',
      this.#onConnected,
    )
    this.#retryConnection()
  }

  constructor({
    pluginId,
    debug = false,
    enabled = true,
    reconnectEveryMs = 300,
    noServerEvents = false,
  }: {
    /**
     * The ID of the plugin, put in front of the name of each of its events.
     */
    pluginId: string
    /**
     * Set this to `true` to log connection attempts and events to the console.
     * @defaultValue false
     */
    debug?: boolean
    /**
     * The time in milliseconds between attempts to connect to the event bus.
     * @defaultValue 300
     */
    reconnectEveryMs?: number
    /**
     * Set this to `false` to disable the client, so that nothing is emitted and listeners are never
     * called.
     * @defaultValue true
     */
    enabled?: boolean
    noServerEvents?: boolean
  }) {
    const runningOnServer = typeof window === 'undefined'

    this.#pluginId = pluginId
    // disables events on server if noServerEvents is active, defaults to #enabled outside this environment
    this.#enabled = enabled && !(noServerEvents && runningOnServer)
    this.#eventTarget = this.getGlobalTarget
    this.#debug = debug
    this.debugLog(' Initializing event subscription for plugin', this.#pluginId)
    this.#queuedEvents = []
    this.#connected = false
    this.#failedToConnect = false
    this.#connectIntervalId = null
    this.#connectEveryMs = reconnectEveryMs
  }

  // for debugging purposes
  get isEnabled() {
    return this.#enabled
  }

  private startConnectLoop() {
    // if connected, trying to connect, or the internalId is already set, do nothing
    if (this.#connectIntervalId !== null || this.#connected) return
    this.debugLog(`Starting connect loop (every ${this.#connectEveryMs}ms)`)

    this.#connectIntervalId = setInterval(
      this.#retryConnection,
      this.#connectEveryMs,
    ) as unknown as number
  }

  private stopConnectLoop() {
    this.#connecting = false

    if (this.#connectIntervalId === null) {
      return
    }
    clearInterval(this.#connectIntervalId)
    this.#connectIntervalId = null
    this.#queuedEvents = []
    this.debugLog('Stopped connect loop')
  }

  private debugLog(...args: Array<any>) {
    if (this.#debug) {
      console.log(`🌴 [tanstack-devtools:${this.#pluginId}-plugin]`, ...args)
    }
  }
  private getGlobalTarget() {
    // server one is the global event target
    if (
      typeof globalThis !== 'undefined' &&
      globalThis.__TANSTACK_EVENT_TARGET__
    ) {
      this.debugLog('Using global event target')
      return globalThis.__TANSTACK_EVENT_TARGET__
    }
    // CLient event target is the browser window object
    if (
      typeof window !== 'undefined' &&
      typeof window.addEventListener !== 'undefined'
    ) {
      this.debugLog('Using window as event target')

      return window
    }
    // Protect against non-web environments like react-native
    // Cache the fallback so listeners, dispatches and removals share one target
    const eventTarget =
      typeof EventTarget !== 'undefined'
        ? (this.#fallbackEventTarget ??= new EventTarget())
        : undefined

    // For non-web environments like react-native
    if (!eventTarget || typeof eventTarget.addEventListener === 'undefined') {
      this.debugLog(
        'No event mechanism available, running in non-web environment',
      )
      return {
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
      }
    }

    this.debugLog('Using fallback EventTarget')
    return eventTarget
  }

  /**
   * Returns the ID the client was created with.
   * @returns The `pluginId` passed to the constructor.
   */
  getPluginId() {
    return this.#pluginId
  }

  private dispatchCustomEventShim(eventName: string, detail: any) {
    try {
      const event = new Event(eventName, {
        detail: detail,
      } as any)
      this.#eventTarget().dispatchEvent(event)
    } catch (e) {
      this.debugLog('Failed to dispatch shim event')
    }
  }

  private dispatchCustomEvent(eventName: string, detail?: any) {
    try {
      this.#eventTarget().dispatchEvent(new CustomEvent(eventName, { detail }))
    } catch (e) {
      this.dispatchCustomEventShim(eventName, detail)
    }
  }

  private emitEventToBus(event: TanStackDevtoolsEvent<string, any>) {
    this.debugLog('Emitting event to client bus', event)
    this.dispatchCustomEvent('tanstack-dispatch-event', event)
  }

  /**
   * Builds the event that `emit` would send, without sending it.
   * @param eventSuffix - The event name without the plugin ID.
   * @param payload - The data to send with the event.
   * @returns The event, with the plugin ID in front of the suffix as its `type`.
   * @example
   * ```ts
   * const event = client.createEventPayload('count-changed', { count: 1 })
   * // { type: 'counter:count-changed', payload: { count: 1 }, pluginId: 'counter' }
   * ```
   */
  createEventPayload<TEvent extends keyof TEventMap & string>(
    eventSuffix: TEvent,
    payload: TEventMap[TEvent],
  ) {
    return {
      type: `${this.#pluginId}:${eventSuffix}`,
      payload,
      pluginId: this.#pluginId,
    }
  }
  /**
   * Sends an event to the event bus, connecting to it first if needed. The event is queued while
   * connecting, and does not reach the bus if an earlier attempt to connect has failed. Listeners added
   * with `withEventTarget` receive it either way. A disabled client drops it entirely.
   * @param eventSuffix - The event name without the plugin ID.
   * @param payload - The data to send with the event.
   * @returns Nothing, so a queued or dropped event cannot be told apart from a sent one.
   * @example
   * ```ts
   * client.emit('count-changed', { count: 1 })
   * ```
   */
  emit<TEvent extends keyof TEventMap & string>(
    eventSuffix: TEvent,
    payload: TEventMap[TEvent],
  ) {
    if (!this.#enabled) {
      this.debugLog(
        'Event bus client is disabled, not emitting event',
        eventSuffix,
        payload,
      )
      return
    }
    if (this.#internalEventTarget) {
      this.debugLog(
        'Emitting event to internal event target',
        eventSuffix,
        payload,
      )
      this.#internalEventTarget.dispatchEvent(
        new CustomEvent(`${this.#pluginId}:${eventSuffix}`, {
          detail: this.createEventPayload(eventSuffix, payload),
        }),
      )
    }

    // wait to connect to the bus
    if (!this.#connected) {
      if (this.#failedToConnect) {
        this.debugLog('Previously failed to connect, not emitting to bus')
        return
      }
      this.debugLog('Bus not available, will be pushed as soon as connected')
      this.#queuedEvents.push(this.createEventPayload(eventSuffix, payload))
      // start connection to event bus
      if (typeof CustomEvent !== 'undefined' && !this.#connecting) {
        this.#connectFunction()
        this.startConnectLoop()
      }
      return
    }
    // emit right now
    return this.emitEventToBus(this.createEventPayload(eventSuffix, payload))
  }

  /**
   * Listens to one event of this plugin. This works without a connection to the event bus and does
   * not start one.
   * @param eventSuffix - The event name without the plugin ID.
   * @param cb - Called with each event. At runtime its `type` includes the plugin ID.
   * @param options - Set `withEventTarget` to also receive the events this client emits directly, even
   * if no bus is connected. With a bus, `cb` is then called twice for each of them.
   * @returns A function that removes the listener.
   * @see {@link EventClient#onAllPluginEvents} to listen to every event of this plugin.
   * @example
   * ```ts
   * const cleanup = client.on('count-changed', (event) => {
   *   console.log(event.payload.count)
   * })
   *
   * cleanup()
   * ```
   */
  on<TEvent extends keyof TEventMap & string>(
    eventSuffix: TEvent,
    cb: (event: TanStackDevtoolsEvent<TEvent, TEventMap[TEvent]>) => void,
    options?: {
      withEventTarget?: boolean
    },
  ) {
    const withEventTarget = options?.withEventTarget ?? false
    const eventName = `${this.#pluginId}:${eventSuffix}` as const
    if (!this.#enabled) {
      this.debugLog(
        'Event bus client is disabled, not registering event',
        eventName,
      )
      return () => {}
    }
    const internalHandler = (e: Event) => {
      cb((e as CustomEvent).detail)
    }
    if (withEventTarget) {
      if (!this.#internalEventTarget) {
        this.#internalEventTarget = new EventTarget()
      }
      this.#internalEventTarget.addEventListener(eventName, internalHandler)
    }
    const handler = (e: Event) => {
      this.debugLog('Received event from bus', (e as CustomEvent).detail)
      cb((e as CustomEvent).detail)
    }
    this.#eventTarget().addEventListener(eventName, handler)
    this.debugLog('Registered event to bus', eventName)
    return () => {
      if (withEventTarget) {
        this.#internalEventTarget?.removeEventListener(
          eventName,
          internalHandler,
        )
      }
      this.#eventTarget().removeEventListener(eventName, handler)
    }
  }

  /**
   * Listens to the events of all plugins, including this one.
   * @param cb - Called with each event that goes through the event bus.
   * @returns A function that removes the listener.
   * @see {@link EventClient#onAllPluginEvents} to listen only to the events of this plugin.
   * @example
   * ```ts
   * const cleanup = client.onAll((event) => {
   *   console.log(event.pluginId, event.type, event.payload)
   * })
   *
   * cleanup()
   * ```
   */
  onAll(cb: (event: TanStackDevtoolsEvent<string, any>) => void) {
    if (!this.#enabled) {
      this.debugLog('Event bus client is disabled, not registering event')
      return () => {}
    }

    const handler = (e: Event) => {
      const event = (e as CustomEvent).detail

      cb(event)
    }
    this.#eventTarget().addEventListener('tanstack-devtools-global', handler)
    return () =>
      this.#eventTarget().removeEventListener(
        'tanstack-devtools-global',
        handler,
      )
  }
  /**
   * Listens to all events of this plugin, whichever client emitted them.
   * @param cb - Called with each event whose `pluginId` is the ID of this client.
   * @returns A function that removes the listener.
   * @see {@link EventClient#onAll} to listen to the events of all plugins.
   * @example
   * ```ts
   * const cleanup = client.onAllPluginEvents((event) => {
   *   console.log(event.type, event.payload)
   * })
   *
   * cleanup()
   * ```
   */
  onAllPluginEvents(cb: (event: AllDevtoolsEvents<TEventMap>) => void) {
    return this.onAll((event) => {
      if (this.#pluginId && event.pluginId !== this.#pluginId) {
        return
      }
      cb(event)
    })
  }
}
