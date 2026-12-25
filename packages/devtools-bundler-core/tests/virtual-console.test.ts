// cspell:ignore cstarted
import { afterEach, describe, expect, it, vi } from 'vitest'
import { generateConsolePipeCode } from '../src/virtual-console'
import type { Mock } from 'vitest'

const TEST_VITE_URL = 'http://localhost:5173'
const SERVER_PREFIX = '%c[Server]%c'
const SERVER_PREFIX_STYLE = 'color: #9333ea; font-weight: bold;'
const SERVER_RESET_STYLE = 'color: inherit;'

type FetchFn = (url: string, init: { body: string }) => Promise<void>

function setupServerErrorConsolePipe() {
  const originalError = console.error
  const originalErrorMock = vi.fn<typeof console.error>()
  const fetchMock = vi.fn<FetchFn>().mockResolvedValue(undefined)

  console.error = originalErrorMock
  vi.stubGlobal('fetch', fetchMock)

  // Shadow `window` so the generated code takes its server branch.
  const code = generateConsolePipeCode(['error'], TEST_VITE_URL)
  new Function('window', code)(undefined)

  return {
    fetchMock,
    originalErrorMock,
    restore: () => {
      console.error = originalError
    },
  }
}

function setupConsolePipe(
  levels: Parameters<typeof generateConsolePipeCode>[0],
) {
  const originalConsoleMethods: Partial<Record<string, typeof console.log>> = {}
  const consoleMocks: Record<string, Mock<typeof console.log>> = {}
  const fetchMock = vi.fn<FetchFn>().mockResolvedValue(undefined)
  const eventSourceUrls: Array<string> = []
  const eventSources: Array<{
    onmessage: ((event: MessageEvent) => void) | null
    onerror: (() => void) | null
  }> = []

  class MockEventSource {
    onmessage: ((event: MessageEvent) => void) | null = null
    onerror: (() => void) | null = null

    constructor(url: string) {
      eventSourceUrls.push(url)
      eventSources.push(this)
    }
  }

  for (const level of levels) {
    originalConsoleMethods[level] = console[level]
    consoleMocks[level] = vi.spyOn(console, level).mockImplementation(() => {})
    console[level] = consoleMocks[level] as typeof console.log
  }

  vi.stubGlobal('fetch', fetchMock)
  vi.stubGlobal('EventSource', MockEventSource)

  const code = generateConsolePipeCode(levels, TEST_VITE_URL)
  new Function(code)()

  return {
    consoleMocks,
    eventSources,
    eventSourceUrls,
    fetchMock,
    restore: () => {
      for (const level of levels) {
        const original = originalConsoleMethods[level]
        if (original) {
          console[level] = original
        }
      }
    },
  }
}

function setupWarnConsolePipe() {
  const setup = setupConsolePipe(['warn'])

  return {
    ...setup,
    originalWarnMock: setup.consoleMocks.warn,
  }
}

function getFirstFetchBody(fetchMock: Mock<FetchFn>) {
  const [, init] = fetchMock.mock.calls[0]!
  return JSON.parse(init.body)
}

function dispatchServerEntries(
  eventSource: { onmessage: ((event: MessageEvent) => void) | null },
  entries: Array<{ level: string; args: Array<unknown> }>,
) {
  eventSource.onmessage?.(
    new MessageEvent('message', {
      data: JSON.stringify({ entries }),
    }),
  )
}

// Only workerd has the `cloudflare:workers` module.
function mockWaitUntil() {
  const waitUntil = vi.fn<(promise: Promise<unknown>) => void>()
  vi.stubGlobal('process', {
    ...process,
    getBuiltinModule: (id: string) =>
      id === 'cloudflare:workers' ? { waitUntil } : undefined,
  })
  return waitUntil
}

describe('virtual-console', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    delete (window as any).__TSD_CONSOLE_PIPE_INITIALIZED__
    delete (globalThis as any).__TSD_SERVER_CONSOLE_PIPE_INITIALIZED__
  })

  it('generates inline code with specified levels', () => {
    const code = generateConsolePipeCode(['log', 'error'], TEST_VITE_URL)

    expect(code).toContain('["log","error"]')
    expect(code).toContain('originalConsole')
    expect(code).toContain('__TSD_CONSOLE_PIPE_INITIALIZED__')
  })

  it('uses fetch to send client logs', () => {
    const code = generateConsolePipeCode(['log'], TEST_VITE_URL)

    expect(code).toContain('/__tsd/console-pipe')
    expect(code).toContain("method: 'POST'")
  })

  it('uses SSE to receive server logs', () => {
    const code = generateConsolePipeCode(['log'], TEST_VITE_URL)

    expect(code).toContain("new EventSource('/__tsd/console-pipe/sse')")
  })

  it('preserves server log format substitutions', () => {
    const { consoleMocks, eventSources, restore } = setupConsolePipe(['log'])

    try {
      dispatchServerEntries(eventSources[0]!, [
        {
          level: 'log',
          args: ['%s info GET %s %d', 'ts', '/route', 200],
        },
      ])

      expect(consoleMocks.log).toHaveBeenCalledWith(
        SERVER_PREFIX + ' %s info GET %s %d',
        SERVER_PREFIX_STYLE,
        SERVER_RESET_STYLE,
        'ts',
        '/route',
        200,
      )
    } finally {
      restore()
    }
  })

  it('treats a substitution-like sequence as literal text when no arguments follow it', () => {
    const { consoleMocks, eventSources, restore } = setupConsolePipe(['log'])

    try {
      dispatchServerEntries(eventSources[0]!, [
        {
          level: 'log',
          args: ['CPU at 100%c'],
        },
      ])

      expect(consoleMocks.log).toHaveBeenCalledWith(
        SERVER_PREFIX,
        SERVER_PREFIX_STYLE,
        SERVER_RESET_STYLE,
        'CPU at 100%c',
      )
    } finally {
      restore()
    }
  })

  it.each([
    {
      name: 'renders %j as JSON through %s',
      args: ['payload %j done', { ok: true }],
      format: 'payload %s done',
      values: ['{"ok":true}'],
    },
    {
      name: 'keeps %j and %d in argument order',
      args: ['%j took %dms', { id: 1 }, 20],
      format: '%s took %dms',
      values: ['{"id":1}', 20],
    },
    {
      name: 'substitutes after an escaped percent pair',
      args: ['%%%s', 'value'],
      format: '%s%s',
      values: ['%', 'value'],
    },
    {
      name: 'keeps %%s as a literal percent followed by s',
      args: ['%%s %s', 'value'],
      format: '%ss %s',
      values: ['%', 'value'],
    },
    {
      name: 'collapses an escaped percent with no substitution',
      args: ['100%% of', 'jobs'],
      format: '100%s of',
      values: ['%', 'jobs'],
    },
    {
      name: 'leaves a substitution with no argument as literal text',
      args: ['%s %s %%', 'value'],
      format: '%s %s %s',
      values: ['value', '%s', '%'],
    },
  ])('$name', ({ args, format, values }) => {
    const { consoleMocks, eventSources, restore } = setupConsolePipe(['log'])

    try {
      dispatchServerEntries(eventSources[0]!, [{ level: 'log', args }])

      expect(consoleMocks.log).toHaveBeenCalledWith(
        SERVER_PREFIX + ' ' + format,
        SERVER_PREFIX_STYLE,
        SERVER_RESET_STYLE,
        ...values,
      )
    } finally {
      restore()
    }
  })

  it('preserves server log css format substitutions', () => {
    const { consoleMocks, eventSources, restore } = setupConsolePipe(['log'])

    try {
      dispatchServerEntries(eventSources[0]!, [
        {
          level: 'log',
          args: ['%cstarted', 'color: green'],
        },
      ])

      expect(consoleMocks.log).toHaveBeenCalledWith(
        SERVER_PREFIX + ' %cstarted',
        SERVER_PREFIX_STYLE,
        SERVER_RESET_STYLE,
        'color: green',
      )
    } finally {
      restore()
    }
  })

  it('preserves empty server log format substitutions', () => {
    const { consoleMocks, eventSources, restore } = setupConsolePipe(['log'])

    try {
      dispatchServerEntries(eventSources[0]!, [
        {
          level: 'log',
          args: ['%s%s%s', '', ' ', 'ok'],
        },
      ])

      expect(consoleMocks.log).toHaveBeenCalledWith(
        SERVER_PREFIX + ' %s%s%s',
        SERVER_PREFIX_STYLE,
        SERVER_RESET_STYLE,
        '',
        ' ',
        'ok',
      )
    } finally {
      restore()
    }
  })

  it('keeps plain server log prefix arguments unchanged', () => {
    const { consoleMocks, eventSources, restore } = setupConsolePipe(['warn'])

    try {
      dispatchServerEntries(eventSources[0]!, [
        {
          level: 'warn',
          args: ['plain message'],
        },
      ])

      expect(consoleMocks.warn).toHaveBeenCalledWith(
        SERVER_PREFIX,
        SERVER_PREFIX_STYLE,
        SERVER_RESET_STYLE,
        'plain message',
      )
    } finally {
      restore()
    }
  })

  it('does not treat non-string first server log args as format strings', () => {
    const { consoleMocks, eventSources, restore } = setupConsolePipe(['log'])

    try {
      dispatchServerEntries(eventSources[0]!, [
        {
          level: 'log',
          args: [{ a: 1 }],
        },
      ])

      expect(consoleMocks.log).toHaveBeenCalledWith(
        SERVER_PREFIX,
        SERVER_PREFIX_STYLE,
        SERVER_RESET_STYLE,
        { a: 1 },
      )
    } finally {
      restore()
    }
  })

  it('includes environment detection', () => {
    const code = generateConsolePipeCode(['log'], TEST_VITE_URL)

    expect(code).toContain("typeof window === 'undefined'")
    expect(code).toContain('isServer')
  })

  it('includes batcher configuration', () => {
    const code = generateConsolePipeCode(['log'], TEST_VITE_URL)

    expect(code).toContain('BATCH_WAIT')
    expect(code).toContain('BATCH_MAX_SIZE')
  })

  it('includes flush functionality', () => {
    const code = generateConsolePipeCode(['log'], TEST_VITE_URL)

    expect(code).toContain('flushBatch')
  })

  it('includes beforeunload listener for browser', () => {
    const code = generateConsolePipeCode(['log'], TEST_VITE_URL)

    expect(code).toContain('beforeunload')
  })

  it('wraps code in IIFE', () => {
    const code = generateConsolePipeCode(['log'], TEST_VITE_URL)

    expect(code).toContain('(function __tsdConsolePipe()')
    expect(code).toContain('})();')
  })

  it('has no external imports', () => {
    const code = generateConsolePipeCode(['log'], TEST_VITE_URL)

    expect(code).not.toContain('import ')
  })

  it('includes vite server URL for server piping', () => {
    const code = generateConsolePipeCode(['log'], TEST_VITE_URL)

    expect(code).toContain(TEST_VITE_URL)
    expect(code).toContain('/__tsd/console-pipe/server')
  })

  it('serializes DOM elements before sending logs', async () => {
    vi.useFakeTimers()

    const { eventSourceUrls, fetchMock, originalWarnMock, restore } =
      setupWarnConsolePipe()

    try {
      const button = document.createElement('button')
      button.id = 'save'
      button.className = 'primary'
      button.type = 'button'
      button.setAttribute('data-testid', 'save-button')

      console.warn('gesture warning', button)

      await vi.advanceTimersByTimeAsync(100)

      expect(originalWarnMock).toHaveBeenCalledWith('gesture warning', button)
      expect(eventSourceUrls).toStrictEqual(['/__tsd/console-pipe/sse'])
      expect(fetchMock).toHaveBeenCalledTimes(1)

      const body = getFirstFetchBody(fetchMock)

      expect(body.entries[0]).toMatchObject({
        level: 'warn',
        source: 'client',
        args: [
          'gesture warning',
          '<button id="save" class="primary" type="button" data-testid="save-button">',
        ],
      })
    } finally {
      restore()
    }
  })

  it('serializes circular refs and Error objects before sending logs', async () => {
    vi.useFakeTimers()

    const { fetchMock, originalWarnMock, restore } = setupWarnConsolePipe()

    try {
      const circular: Record<string, unknown> = { name: 'root' }
      circular.self = circular
      const error = new Error('boom')

      console.warn('complex warning', circular, error)

      await vi.advanceTimersByTimeAsync(100)

      expect(originalWarnMock).toHaveBeenCalledWith(
        'complex warning',
        circular,
        error,
      )
      expect(fetchMock).toHaveBeenCalledTimes(1)

      const body = getFirstFetchBody(fetchMock)

      expect(body.entries[0].args[1]).toStrictEqual({
        name: 'root',
        self: '[Circular]',
      })
      expect(body.entries[0].args[2]).toMatchObject({
        name: 'Error',
        message: 'boom',
      })
      expect(body.entries[0].args[2].stack).toBeTypeOf('string')
    } finally {
      restore()
    }
  })

  it('limits large console payloads before sending logs', async () => {
    vi.useFakeTimers()

    const { fetchMock, restore } = setupWarnConsolePipe()

    try {
      const longArray = Array.from({ length: 101 }, (_, index) => index)
      const manyKeys: Record<string, number> = {}
      for (let index = 0; index < 101; index++) {
        manyKeys['key' + index] = index
      }
      const longString = 'x'.repeat(10001)
      const typedArray = new Uint8Array(1024)
      const deepObject = {
        a: {
          b: {
            c: {
              d: {
                e: {
                  f: {
                    g: 'too deep',
                  },
                },
              },
            },
          },
        },
      }

      console.warn(
        'large payload',
        longArray,
        manyKeys,
        longString,
        typedArray,
        deepObject,
      )

      await vi.advanceTimersByTimeAsync(100)

      const body = getFirstFetchBody(fetchMock)

      expect(body.entries[0].args[1]).toHaveLength(101)
      expect(body.entries[0].args[1][100]).toBe('... (1 more)')
      expect(Object.keys(body.entries[0].args[2])).toHaveLength(101)
      expect(body.entries[0].args[2]['...']).toBe('(1 more keys)')
      expect(body.entries[0].args[3].startsWith('x'.repeat(10000))).toBe(true)
      expect(body.entries[0].args[3]).toContain('... (1 more chars)')
      expect(body.entries[0].args[4]).toBe('[Uint8Array(1024)]')
      expect(body.entries[0].args[5].a.b.c.d.e.f).toBe('[MaxDepth]')
    } finally {
      restore()
    }
  })

  it('does not send browser logs that Vite forwarded to the terminal back to the browser', async () => {
    vi.useFakeTimers()

    const { fetchMock, originalErrorMock, restore } =
      setupServerErrorConsolePipe()

    try {
      // The shape of a Vite 8 `server.forwardConsole` line.
      const forwarded =
        '\x1b[2m9:27:59 PM\x1b[22m \x1b[36m\x1b[1m[vite]\x1b[22m\x1b[39m \x1b[2m(client)\x1b[22m \x1b[2m[console.error] \x1b[22m[Server] seed'

      console.error(forwarded)
      await vi.advanceTimersByTimeAsync(100)

      expect(originalErrorMock).toHaveBeenCalledWith(forwarded)
      expect(fetchMock).not.toHaveBeenCalled()

      // A server log that only mentions the marker is still sent.
      console.error('request hit [console.error] detail')
      await vi.advanceTimersByTimeAsync(100)

      expect(fetchMock).toHaveBeenCalledTimes(1)
      expect(getFirstFetchBody(fetchMock).entries[0]).toMatchObject({
        level: 'error',
        source: 'server',
        args: ['request hit [console.error] detail'],
      })
    } finally {
      restore()
    }
  })

  it('does not throw when logging a cross-origin Window proxy that throws SecurityError on property access', async () => {
    vi.useFakeTimers()

    const { fetchMock, originalWarnMock, restore } = setupWarnConsolePipe()

    try {
      const securityError = new DOMException(
        'Failed to read a named property from \'Window\': Blocked a frame with origin "http://127.0.0.1:3939" from accessing a cross-origin frame.',
        'SecurityError',
      )
      const crossOriginWindow = new Proxy(
        {},
        {
          get() {
            throw securityError
          },
          getPrototypeOf() {
            throw securityError
          },
          ownKeys() {
            throw securityError
          },
        },
      )

      expect(() => {
        console.warn('cross-origin', crossOriginWindow, [
          'ok',
          crossOriginWindow,
        ])
      }).not.toThrow()

      await vi.advanceTimersByTimeAsync(100)

      expect(originalWarnMock).toHaveBeenCalledTimes(1)
      expect(originalWarnMock?.mock.calls[0]?.[0]).toBe('cross-origin')
      expect(originalWarnMock?.mock.calls[0]?.[1]).toBe(crossOriginWindow)
      expect(fetchMock).toHaveBeenCalledTimes(1)

      const body = getFirstFetchBody(fetchMock)
      expect(body.entries[0].args[0]).toBe('cross-origin')
      expect(body.entries[0].args[1]).toContain('SecurityError')
      expect(body.entries[0].args[2][0]).toBe('ok')
      expect(body.entries[0].args[2][1]).toContain('SecurityError')
    } finally {
      restore()
    }
  })

  it('sends server logs in one batch after a delay', async () => {
    vi.useFakeTimers()

    const { fetchMock, restore } = setupServerErrorConsolePipe()

    try {
      console.error('first')
      console.error('second')
      await vi.advanceTimersByTimeAsync(49)
      expect(fetchMock).not.toHaveBeenCalled()

      await vi.advanceTimersByTimeAsync(1)
      expect(fetchMock).toHaveBeenCalledTimes(1)
      expect(getFirstFetchBody(fetchMock).entries).toMatchObject([
        { args: ['first'] },
        { args: ['second'] },
      ])
    } finally {
      restore()
    }
  })

  it('keeps a Cloudflare Worker alive until a batch of logs is sent', async () => {
    vi.useFakeTimers()

    const waitUntil = mockWaitUntil()
    const { fetchMock, restore } = setupServerErrorConsolePipe()

    try {
      let respond!: () => void
      fetchMock.mockReturnValue(
        new Promise((resolve) => {
          respond = resolve
        }),
      )
      const settled = vi.fn<() => void>()

      console.error('first')
      console.error('second')

      // One promise covers the whole batch.
      expect(waitUntil).toHaveBeenCalledTimes(1)
      void waitUntil.mock.calls[0]![0].then(settled)

      await vi.advanceTimersByTimeAsync(50)
      expect(fetchMock).toHaveBeenCalledTimes(1)
      expect(getFirstFetchBody(fetchMock).entries).toHaveLength(2)
      expect(settled).not.toHaveBeenCalled()

      respond()
      await vi.advanceTimersByTimeAsync(0)
      expect(settled).toHaveBeenCalledTimes(1)
    } finally {
      restore()
    }
  })

  it('settles every promise a Cloudflare Worker waits for when a full batch is sent early', async () => {
    vi.useFakeTimers()

    const waitUntil = mockWaitUntil()
    const { fetchMock, restore } = setupServerErrorConsolePipe()

    try {
      for (let index = 0; index < 20; index++) {
        console.error(index)
      }

      expect(fetchMock).toHaveBeenCalledTimes(1)
      expect(getFirstFetchBody(fetchMock).entries).toHaveLength(20)
      // The timer of the batch, and the request that was sent before it ran.
      expect(waitUntil).toHaveBeenCalledTimes(2)

      await vi.advanceTimersByTimeAsync(50)
      await Promise.all(waitUntil.mock.calls.map(([promise]) => promise))
      expect(fetchMock).toHaveBeenCalledTimes(1)
    } finally {
      restore()
    }
  })

  it('does not send the next batch early with the timer of a full batch', async () => {
    vi.useFakeTimers()

    const waitUntil = mockWaitUntil()
    const { fetchMock, restore } = setupServerErrorConsolePipe()

    try {
      for (let index = 0; index < 20; index++) {
        console.error(index)
      }
      await vi.advanceTimersByTimeAsync(30)
      console.error('next')

      // The timer of the full batch runs here.
      await vi.advanceTimersByTimeAsync(20)
      expect(fetchMock).toHaveBeenCalledTimes(1)

      console.error('last')
      await vi.advanceTimersByTimeAsync(30)
      expect(fetchMock).toHaveBeenCalledTimes(2)
      expect(
        JSON.parse(fetchMock.mock.calls[1]![1].body).entries,
      ).toMatchObject([{ args: ['next'] }, { args: ['last'] }])

      await Promise.all(waitUntil.mock.calls.map(([promise]) => promise))
    } finally {
      restore()
    }
  })

  it('keeps logs from outside of a Cloudflare Worker request for the next batch', async () => {
    vi.useFakeTimers()

    // The global scope of a Worker allows neither `waitUntil` nor timers.
    let inRequest = false
    const assertInRequest = () => {
      if (!inRequest) {
        throw new Error('Disallowed operation called within global scope')
      }
    }
    const startTimer = setTimeout
    vi.stubGlobal('setTimeout', (callback: () => void, delay: number) => {
      assertInRequest()
      return startTimer(callback, delay)
    })
    mockWaitUntil().mockImplementation(assertInRequest)
    const { fetchMock, originalErrorMock, restore } =
      setupServerErrorConsolePipe()

    try {
      expect(() => console.error('outside')).not.toThrow()
      expect(originalErrorMock).toHaveBeenCalledWith('outside')

      inRequest = true
      console.error('inside')
      await vi.advanceTimersByTimeAsync(50)

      expect(fetchMock).toHaveBeenCalledTimes(1)
      expect(getFirstFetchBody(fetchMock).entries).toMatchObject([
        { args: ['outside'] },
        { args: ['inside'] },
      ])
    } finally {
      restore()
    }
  })
})
