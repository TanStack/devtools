// cspell:ignore myhost
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ClientEventBus } from '../src/client/client'

// Stub BroadcastChannel since it's not available in test environment
vi.stubGlobal(
  'BroadcastChannel',
  class {
    postMessage = vi.fn<BroadcastChannel['postMessage']>()
    addEventListener = vi.fn<BroadcastChannel['addEventListener']>()
    removeEventListener = vi.fn<BroadcastChannel['removeEventListener']>()
    close = vi.fn<BroadcastChannel['close']>()
    onmessage: any = null
  },
)

// Track WebSocket and EventSource constructor calls
const mockWebSocketInstances: Array<any> = []
const mockEventSourceInstances: Array<any> = []

function createMockWebSocketClass() {
  const cls = class MockWebSocket {
    static OPEN = 1
    static CLOSED = 3
    url: string
    readyState = 1
    onmessage: any = null
    onclose: any = null
    onerror: any = null
    send = vi.fn<WebSocket['send']>()
    close = vi.fn<WebSocket['close']>()
    constructor(url: string) {
      this.url = url
      mockWebSocketInstances.push(this)
    }
  }
  return cls
}

function createMockEventSourceClass() {
  return class MockEventSource {
    url: string
    onmessage: any = null
    close = vi.fn<EventSource['close']>()
    constructor(url: string) {
      this.url = url
      mockEventSourceInstances.push(this)
    }
  }
}

function createConnectingWebSocketClass() {
  // Starts in CONNECTING state; tests flip readyState and fire onopen manually.
  return class ConnectingWebSocket {
    static CONNECTING = 0
    static OPEN = 1
    static CLOSED = 3
    url: string
    readyState = 0 // CONNECTING
    onopen: any = null
    onmessage: any = null
    onclose: any = null
    onerror: any = null
    send = vi.fn<WebSocket['send']>()
    close = vi.fn<WebSocket['close']>()
    constructor(url: string) {
      this.url = url
      mockWebSocketInstances.push(this)
    }
  }
}

function createThrowingWebSocketClass() {
  return class ThrowingWebSocket {
    static OPEN = 1
    static CLOSED = 3
    constructor() {
      throw new Error('WS not available')
    }
  }
}

describe('ClientEventBus', () => {
  beforeEach(() => {
    mockWebSocketInstances.length = 0
    mockEventSourceInstances.length = 0
    vi.stubGlobal('WebSocket', createMockWebSocketClass())
    vi.stubGlobal('EventSource', createMockEventSourceClass())
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({}))
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('constructor defaults', () => {
    it('should initialize with default values', () => {
      const bus = new ClientEventBus()
      bus.start()
      // Default does not connect to server bus, so no WS/SSE created
      expect(mockWebSocketInstances).toHaveLength(0)
      expect(mockEventSourceInstances).toHaveLength(0)
      bus.stop()
    })

    it('should prefer explicit config over bundler-injected defaults', () => {
      Object.assign(globalThis, {
        __TANSTACK_DEVTOOLS_PORT__: 4206,
        __TANSTACK_DEVTOOLS_HOST__: 'localhost',
        __TANSTACK_DEVTOOLS_PROTOCOL__: 'http',
      })

      let bus: ClientEventBus | undefined
      try {
        bus = new ClientEventBus({
          connectToServerBus: true,
          port: 443,
          host: 'devtools.example.com',
          protocol: 'https',
        })
        bus.start()

        expect(mockWebSocketInstances[0].url).toBe(
          'wss://devtools.example.com:443/__devtools/ws',
        )
      } finally {
        bus?.stop()
        Reflect.deleteProperty(globalThis, '__TANSTACK_DEVTOOLS_PORT__')
        Reflect.deleteProperty(globalThis, '__TANSTACK_DEVTOOLS_HOST__')
        Reflect.deleteProperty(globalThis, '__TANSTACK_DEVTOOLS_PROTOCOL__')
      }
    })
  })

  describe('connectWebSocket with protocol', () => {
    it('should use ws:// when protocol is http (default)', () => {
      const bus = new ClientEventBus({
        connectToServerBus: true,
        port: 4206,
        host: 'localhost',
        protocol: 'http',
      })
      bus.start()

      expect(mockWebSocketInstances).toHaveLength(1)
      expect(mockWebSocketInstances[0].url).toBe(
        'ws://localhost:4206/__devtools/ws',
      )
      bus.stop()
    })

    it('should use wss:// when protocol is https', () => {
      const bus = new ClientEventBus({
        connectToServerBus: true,
        port: 4206,
        host: 'localhost',
        protocol: 'https',
      })
      bus.start()

      expect(mockWebSocketInstances).toHaveLength(1)
      expect(mockWebSocketInstances[0].url).toBe(
        'wss://localhost:4206/__devtools/ws',
      )
      bus.stop()
    })

    it('should use custom host in WebSocket URL', () => {
      const bus = new ClientEventBus({
        connectToServerBus: true,
        port: 9999,
        host: 'myhost.local',
        protocol: 'http',
      })
      bus.start()

      expect(mockWebSocketInstances[0].url).toBe(
        'ws://myhost.local:9999/__devtools/ws',
      )
      bus.stop()
    })

    it('should use custom host and https in WebSocket URL', () => {
      const bus = new ClientEventBus({
        connectToServerBus: true,
        port: 443,
        host: 'secure.example.com',
        protocol: 'https',
      })
      bus.start()

      expect(mockWebSocketInstances[0].url).toBe(
        'wss://secure.example.com:443/__devtools/ws',
      )
      bus.stop()
    })
  })

  describe('connectSSE with protocol', () => {
    it('should use http:// when protocol is http', () => {
      // Make WebSocket constructor throw to force SSE fallback
      vi.stubGlobal('WebSocket', createThrowingWebSocketClass())

      const bus = new ClientEventBus({
        connectToServerBus: true,
        port: 4206,
        host: 'localhost',
        protocol: 'http',
      })
      bus.start()

      expect(mockEventSourceInstances).toHaveLength(1)
      expect(mockEventSourceInstances[0].url).toBe(
        'http://localhost:4206/__devtools/sse',
      )
      bus.stop()
    })

    it('should use https:// when protocol is https', () => {
      vi.stubGlobal('WebSocket', createThrowingWebSocketClass())

      const bus = new ClientEventBus({
        connectToServerBus: true,
        port: 4206,
        host: 'localhost',
        protocol: 'https',
      })
      bus.start()

      expect(mockEventSourceInstances).toHaveLength(1)
      expect(mockEventSourceInstances[0].url).toBe(
        'https://localhost:4206/__devtools/sse',
      )
      bus.stop()
    })

    it('should use custom host in SSE URL', () => {
      vi.stubGlobal('WebSocket', createThrowingWebSocketClass())

      const bus = new ClientEventBus({
        connectToServerBus: true,
        port: 8080,
        host: 'dev.example.com',
        protocol: 'https',
      })
      bus.start()

      expect(mockEventSourceInstances[0].url).toBe(
        'https://dev.example.com:8080/__devtools/sse',
      )
      bus.stop()
    })
  })

  describe('emitToServer with protocol and host', () => {
    it('should use correct protocol and host in fetch URL when using SSE fallback', () => {
      // Make WebSocket constructor throw to force SSE fallback
      vi.stubGlobal('WebSocket', createThrowingWebSocketClass())

      const bus = new ClientEventBus({
        connectToServerBus: true,
        port: 9999,
        host: 'myhost',
        protocol: 'https',
      })
      bus.start()

      // Dispatch an event to trigger emitToServer
      window.dispatchEvent(
        new CustomEvent('tanstack-dispatch-event', {
          detail: {
            type: 'test-event',
            payload: { foo: 'bar' },
          },
        }),
      )

      expect(fetch).toHaveBeenCalledWith(
        'https://myhost:9999/__devtools/send',
        expect.objectContaining({
          method: 'POST',
          // JSON would make the browser send a preflight request first
          headers: { 'Content-Type': 'text/plain' },
        }),
      )
      bus.stop()
    })

    it('should use http://localhost by default in fetch URL', () => {
      vi.stubGlobal('WebSocket', createThrowingWebSocketClass())

      const bus = new ClientEventBus({
        connectToServerBus: true,
      })
      bus.start()

      window.dispatchEvent(
        new CustomEvent('tanstack-dispatch-event', {
          detail: {
            type: 'test-event',
            payload: {},
          },
        }),
      )

      expect(fetch).toHaveBeenCalledWith(
        'http://localhost:4206/__devtools/send',
        expect.objectContaining({
          method: 'POST',
        }),
      )
      bus.stop()
    })
  })

  describe('emitToServer while WebSocket is connecting', () => {
    it('should queue events while connecting and flush them once the socket opens', () => {
      vi.stubGlobal('WebSocket', createConnectingWebSocketClass())

      const bus = new ClientEventBus({ connectToServerBus: true })
      bus.start()

      const socket = mockWebSocketInstances[0]
      expect(socket.readyState).toBe(0) // CONNECTING

      // Events emitted while connecting must not be sent yet...
      window.dispatchEvent(
        new CustomEvent('tanstack-dispatch-event', {
          detail: { type: 'queued:event', payload: { n: 1 } },
        }),
      )
      window.dispatchEvent(
        new CustomEvent('tanstack-dispatch-event', {
          detail: { type: 'queued:event', payload: { n: 2 } },
        }),
      )
      expect(socket.send).not.toHaveBeenCalled()

      // ...but flushed in order as soon as the connection opens.
      socket.readyState = 1 // OPEN
      socket.onopen?.()

      expect(socket.send).toHaveBeenCalledTimes(2)
      expect(socket.send.mock.calls[0][0]).toContain('"n":1')
      expect(socket.send.mock.calls[1][0]).toContain('"n":2')
      bus.stop()
    })

    it('should send immediately once the socket is open', () => {
      vi.stubGlobal('WebSocket', createConnectingWebSocketClass())

      const bus = new ClientEventBus({ connectToServerBus: true })
      bus.start()

      const socket = mockWebSocketInstances[0]
      socket.readyState = 1 // OPEN
      socket.onopen?.()

      window.dispatchEvent(
        new CustomEvent('tanstack-dispatch-event', {
          detail: { type: 'live:event', payload: {} },
        }),
      )

      expect(socket.send).toHaveBeenCalledTimes(1)
      bus.stop()
    })

    it('should drop queued events if the socket closes before opening', () => {
      vi.stubGlobal('WebSocket', createConnectingWebSocketClass())

      const bus = new ClientEventBus({ connectToServerBus: true })
      bus.start()

      const socket = mockWebSocketInstances[0]
      window.dispatchEvent(
        new CustomEvent('tanstack-dispatch-event', {
          detail: { type: 'queued:event', payload: {} },
        }),
      )

      // Connection fails before ever opening.
      socket.readyState = 3 // CLOSED
      socket.onclose?.()

      // Re-flushing (e.g. a late open) must not send the dropped events.
      socket.onopen?.()
      expect(socket.send).not.toHaveBeenCalled()
      bus.stop()
    })
  })

  describe('event dispatching', () => {
    it('should emit events to a subscribed listener', () => {
      const bus = new ClientEventBus()
      bus.start()
      const handler = vi.fn<(event: Event) => void>()
      window.addEventListener('test:event', handler)

      window.dispatchEvent(
        new CustomEvent('tanstack-dispatch-event', {
          detail: {
            type: 'test:event',
            payload: { foo: 'bar' },
          },
        }),
      )
      expect(handler).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'test:event',
          detail: { type: 'test:event', payload: { foo: 'bar' } },
        }),
      )
      window.removeEventListener('test:event', handler)
      bus.stop()
    })

    it('should emit events to global listeners', () => {
      const bus = new ClientEventBus()
      bus.start()
      const handler = vi.fn<(event: Event) => void>()
      window.addEventListener('tanstack-devtools-global', handler)

      window.dispatchEvent(
        new CustomEvent('tanstack-dispatch-event', {
          detail: {
            type: 'test:event',
            payload: { foo: 'bar' },
          },
        }),
      )
      expect(handler).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'tanstack-devtools-global',
          detail: { type: 'test:event', payload: { foo: 'bar' } },
        }),
      )
      window.removeEventListener('tanstack-devtools-global', handler)
      bus.stop()
    })
  })

  describe('debug logging', () => {
    it('should log when debug is enabled', () => {
      const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
      const bus = new ClientEventBus({ debug: true })
      bus.start()

      expect(logSpy).toHaveBeenCalledWith(
        '🌴 [tanstack-devtools:client-bus]',
        'Initializing client event bus',
      )
      bus.stop()
    })

    it('should not log when debug is disabled', () => {
      const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
      const bus = new ClientEventBus({ debug: false })
      bus.start()

      expect(logSpy).not.toHaveBeenCalled()
      bus.stop()
    })
  })

  describe('stop()', () => {
    it('should clean up event listeners on stop', () => {
      const bus = new ClientEventBus()
      bus.start()

      const handler = vi.fn<(event: Event) => void>()
      window.addEventListener('test:cleanup', handler)

      bus.stop()

      // After stop, dispatching should not trigger the bus dispatcher
      // (but the direct listener on window still works)
      window.dispatchEvent(
        new CustomEvent('tanstack-dispatch-event', {
          detail: { type: 'test:cleanup', payload: {} },
        }),
      )
      expect(handler).not.toHaveBeenCalled()
      window.removeEventListener('test:cleanup', handler)
    })

    it('should close WebSocket on stop', () => {
      const bus = new ClientEventBus({ connectToServerBus: true })
      bus.start()

      expect(mockWebSocketInstances).toHaveLength(1)
      bus.stop()

      expect(mockWebSocketInstances[0].close).toHaveBeenCalledWith()
    })

    it('should close EventSource on stop', () => {
      vi.stubGlobal('WebSocket', createThrowingWebSocketClass())

      const bus = new ClientEventBus({ connectToServerBus: true })
      bus.start()

      expect(mockEventSourceInstances).toHaveLength(1)
      bus.stop()

      expect(mockEventSourceInstances[0].close).toHaveBeenCalledWith()
    })
  })
})
