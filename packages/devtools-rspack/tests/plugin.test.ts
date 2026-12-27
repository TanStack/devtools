// @vitest-environment node

import { EventEmitter } from 'node:events'
import {
  getConsolePipeUrl,
  getDevServerOrigin,
  getDevtoolsConnection,
} from '@tanstack/devtools-bundler-core'
import { ServerEventBus } from '@tanstack/devtools-event-bus/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TanStackDevtoolsRspackPlugin } from '../src/plugin'

// The paths of the entries that the plugin adds.
const addedEntries: Array<[entry: string, options: { name?: string }]> = []

function mockCompiler(mode: 'development' | 'production') {
  return {
    options: {
      mode,
      module: { rules: [] as Array<any> },
      devServer: {} as any,
      target: 'web',
      experiments: {} as any,
    },
    context: '/proj',
    webpack: {
      EntryPlugin: class {
        constructor(
          _context: string,
          private entry: string,
          private options: { name?: string },
        ) {}
        apply() {
          addedEntries.push([this.entry, this.options])
        }
      },
    },
    hooks: {
      beforeCompile: {
        tap: vi.fn<(name: string, fn: () => void) => void>(),
        tapPromise: vi.fn<(name: string, fn: () => Promise<unknown>) => void>(),
      },
      watchRun: {
        tapPromise: vi.fn<(name: string, fn: () => Promise<void>) => void>(),
      },
      watchClose: { tap: vi.fn<(name: string, fn: () => void) => void>() },
      done: { tap: vi.fn<(name: string, fn: () => void) => void>() },
    },
  }
}

describe('TanStackDevtoolsRspackPlugin', () => {
  describe('console pipe entry', () => {
    beforeEach(() => {
      addedEntries.length = 0
    })

    it('adds the module that the loader fills to every entry', () => {
      const c = mockCompiler('development')
      new TanStackDevtoolsRspackPlugin().apply(c as any)

      expect(addedEntries).toStrictEqual([
        [
          expect.stringMatching(/[\\/]console-pipe-entry\.ts$/),
          // Without a name, it is added to all entries.
          { name: undefined },
        ],
      ])
      const rule = c.options.module.rules.find(
        (r: any) => r.include === addedEntries[0]![0],
      )
      expect(rule.use[0].loader).toContain('loader')
      expect(rule.use[0].options.isConsolePipeEntry).toBe(true)
    })

    it.each([
      ['in production', 'production', {}],
      [
        'when console piping is disabled',
        'development',
        { consolePiping: { enabled: false } },
      ],
    ] as const)('is not added %s', (_, mode, args) => {
      new TanStackDevtoolsRspackPlugin(args).apply(mockCompiler(mode) as any)
      expect(addedEntries).toStrictEqual([])
    })
  })

  it('injects the loader rule for js/ts/jsx/tsx', () => {
    const c = mockCompiler('development')
    new TanStackDevtoolsRspackPlugin().apply(c as any)
    // The task-specified rule test is `/\.[cm]?[jt]sx?$/`; assert it functionally
    // matches every extension rather than relying on a brittle string include.
    const rule = c.options.module.rules.find(
      (r: any) => r.test instanceof RegExp && r.test.test('foo.jsx'),
    )
    expect(rule).toBeDefined()
    expect(rule.test.test('foo.js')).toBe(true)
    expect(rule.test.test('foo.ts')).toBe(true)
    expect(rule.test.test('foo.tsx')).toBe(true)
    expect(String(rule.use?.[0]?.loader ?? rule.loader)).toContain('loader')
  })

  it('also injects a node_modules-scoped rule for @tanstack/devtools|event-bus packages', () => {
    const c = mockCompiler('development')
    new TanStackDevtoolsRspackPlugin().apply(c as any)

    // Exactly one rule has no `exclude` and a narrow `include` matching only
    // @tanstack/devtools*/@tanstack/event-bus* packages under node_modules
    // (covering both a flat node_modules layout and pnpm's nested
    // `.pnpm/<pkg>/node_modules/<pkg>` virtual-store layout).
    const scopedRules = c.options.module.rules.filter(
      (r: any) => r.exclude === undefined && r.include instanceof RegExp,
    )
    expect(scopedRules).toHaveLength(1)
    const scopedRule = scopedRules[0]

    const nodeModulesSample =
      '/repo/node_modules/@tanstack/devtools-event-bus/dist/client/client.js'
    const pnpmNestedSample =
      '/repo/node_modules/.pnpm/@tanstack+devtools-event-bus@1.0.0/node_modules/@tanstack/devtools-event-bus/dist/client/client.js'
    expect(scopedRule.include.test(nodeModulesSample)).toBe(true)
    expect(scopedRule.include.test(pnpmNestedSample)).toBe(true)
    expect(String(scopedRule.use?.[0]?.loader ?? scopedRule.loader)).toContain(
      'loader',
    )

    // The general rule (the other one) still excludes ordinary node_modules
    // code and processes ordinary app source.
    const generalRule = c.options.module.rules.find(
      (r: any) => r !== scopedRule,
    )
    expect(generalRule.exclude.test('/repo/node_modules/react/index.js')).toBe(
      true,
    )
    expect(generalRule.exclude.test('/repo/src/app.tsx')).toBe(false)
  })

  it('wraps devServer.setupMiddlewares in development', () => {
    const c = mockCompiler('development')
    new TanStackDevtoolsRspackPlugin().apply(c as any)
    expect(c.options.devServer.setupMiddlewares).toBeTypeOf('function')
  })

  it('does not wrap setupMiddlewares in production', () => {
    const c = mockCompiler('production')
    new TanStackDevtoolsRspackPlugin().apply(c as any)
    expect(c.options.devServer.setupMiddlewares).toBeUndefined()
  })

  it('records the dev-server origin from options.devServer.port', () => {
    const c = mockCompiler('development')
    c.options.devServer.port = 3100
    new TanStackDevtoolsRspackPlugin().apply(c as any)
    expect(getDevServerOrigin()?.port).toBe(3100)
  })

  describe('persistent cache version', () => {
    function compile(
      cache: any,
      configPort: number,
      server?: { options: { port: number }; isTlsServer?: boolean },
    ) {
      const c = mockCompiler('development')
      c.options.experiments.cache = cache
      c.options.devServer.port = configPort
      new TanStackDevtoolsRspackPlugin({
        eventBusConfig: { enabled: false },
      }).apply(c as any)
      if (server) c.options.devServer.setupMiddlewares([], server)
      const beforeCompile = c.hooks.beforeCompile.tap.mock.calls[0]![1]
      beforeCompile()
      beforeCompile() // a rebuild must not change the version again
      return c.options.experiments.cache
    }
    const persistent = () => ({ type: 'persistent', version: 'user' })

    it('contains the port the dev server listens on', () => {
      expect(
        compile(persistent(), 3100, { options: { port: 3101 } }).version,
      ).toBe('user|@tanstack/devtools-rspack:http:3101')
    })

    it('changes with the protocol of the dev server', () => {
      const version = (isTlsServer: boolean) =>
        compile(persistent(), 3100, { options: { port: 3100 }, isTlsServer })
          .version
      expect(version(true)).toBe('user|@tanstack/devtools-rspack:https:3100')
      expect(version(true)).not.toBe(version(false))
    })

    it('contains the configured port without a dev server', () => {
      expect(compile(persistent(), 3100).version).toBe(
        'user|@tanstack/devtools-rspack:http:3100',
      )
    })

    it.each([true, false, undefined, { type: 'memory' }])(
      'leaves %o alone',
      (cache) => {
        const before = structuredClone(cache)
        expect(compile(cache, 3100)).toStrictEqual(before)
      },
    )
  })

  it.each([
    [true, 'https'],
    [false, 'http'],
  ])(
    'records the protocol of the dev server when isTlsServer is %s',
    (isTlsServer, protocol) => {
      const c = mockCompiler('development')
      new TanStackDevtoolsRspackPlugin({
        eventBusConfig: { enabled: false },
      }).apply(c as any)
      c.options.devServer.setupMiddlewares([], {
        options: { port: 3101 },
        isTlsServer,
      })
      expect(getDevServerOrigin()).toStrictEqual({
        port: 3101,
        host: 'localhost',
        protocol,
      })
    },
  )
})

describe('waiting for the event bus before compiling', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  function startDevServer(start: () => Promise<number>) {
    vi.spyOn(ServerEventBus.prototype, 'start').mockImplementation(start)
    const c = mockCompiler('development')
    new TanStackDevtoolsRspackPlugin({ eventBusConfig: { port: 4777 } }).apply(
      c as any,
    )
    c.options.devServer.setupMiddlewares([], {})
    const compiled = vi.fn<() => void>()
    void c.hooks.beforeCompile.tapPromise.mock.calls[0]![1]().then(compiled)
    return compiled
  }

  it('compiles once the connection holds the bound port', async () => {
    const compiled = startDevServer(
      () => new Promise((resolve) => setTimeout(() => resolve(60237), 100)),
    )

    await vi.advanceTimersByTimeAsync(99)
    expect(compiled).not.toHaveBeenCalled()
    expect(getDevtoolsConnection().port).toBe(4777)

    await vi.advanceTimersByTimeAsync(1)
    expect(compiled).toHaveBeenCalledTimes(1)
    expect(getDevtoolsConnection().port).toBe(60237)
  })

  it('compiles with the configured port if the bus never starts', async () => {
    const compiled = startDevServer(() => new Promise(() => {}))

    await vi.advanceTimersByTimeAsync(999)
    expect(compiled).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(1)
    expect(compiled).toHaveBeenCalledTimes(1)
    expect(getDevtoolsConnection().port).toBe(4777)
  })
})

describe('console pipe server', () => {
  function setupDevServer(isTlsServer: boolean, enabled = true) {
    const c = mockCompiler('development')
    new TanStackDevtoolsRspackPlugin({
      eventBusConfig: { enabled: false },
      consolePiping: { enabled },
    }).apply(c as any)
    const [middleware] = c.options.devServer.setupMiddlewares([], {
      options: { port: 3100 },
      isTlsServer,
    })
    // Stopping the dev server closes the watching of its compiler.
    const stop = () =>
      c.hooks.watchClose.tap.mock.calls.forEach(([, fn]) => fn())
    // Rspack waits for this before the loader runs.
    const ready = c.hooks.beforeCompile.tapPromise.mock.calls[0]![1]()
    return { stop, ready, middleware: middleware.middleware }
  }

  async function startDevServer(isTlsServer: boolean, enabled?: boolean) {
    const devServer = setupDevServer(isTlsServer, enabled)
    await devServer.ready
    return devServer
  }

  const connectBrowser = (middleware: any) => {
    const write = vi.fn<(data: string) => void>()
    middleware(
      Object.assign(new EventEmitter(), {
        method: 'GET',
        url: '/__tsd/console-pipe/sse',
        headers: { host: 'localhost' },
      }),
      { setHeader: () => {}, write },
      () => {},
    )
    return write
  }

  function sendServerLog(url: string) {
    return fetch(`${url}/__tsd/console-pipe/server`, {
      method: 'POST',
      body: JSON.stringify({
        entries: [{ level: 'log', args: ['hello'], timestamp: 1 }],
      }),
    })
  }

  it('sends server logs to the browser with HTTPS', async () => {
    const { stop, middleware } = await startDevServer(true)
    const url = getConsolePipeUrl()
    expect(url).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/)

    const browser = connectBrowser(middleware)
    await sendServerLog(url!)
    expect(browser).toHaveBeenCalledExactlyOnceWith(
      'data: {"entries":[{"level":"log","args":["hello"],"source":"server","timestamp":1}]}\n\n',
    )

    stop()
    await sendServerLog(url!)
    expect(browser).toHaveBeenCalledTimes(1)
  })

  it('keeps its URL when the dev server restarts', async () => {
    const { stop } = await startDevServer(true)
    const url = getConsolePipeUrl()
    stop()
    await startDevServer(true)
    expect(url).not.toBeNull()
    expect(getConsolePipeUrl()).toBe(url)
  })

  it('only sends server logs to the new dev server after a restart', async () => {
    const oldServer = await startDevServer(true)
    const oldBrowser = connectBrowser(oldServer.middleware)
    oldServer.stop()
    const { stop, middleware } = await startDevServer(true)
    const browser = connectBrowser(middleware)
    await sendServerLog(getConsolePipeUrl()!)
    stop()

    expect(browser).toHaveBeenCalledTimes(1)
    expect(oldBrowser).not.toHaveBeenCalled()
  })

  it('disconnects a dev server that stops before the connection is there', async () => {
    const { stop, ready, middleware } = setupDevServer(true)
    const browser = connectBrowser(middleware)
    stop()
    await ready
    await sendServerLog(getConsolePipeUrl()!)

    expect(browser).not.toHaveBeenCalled()
  })

  it('is not used with HTTP', async () => {
    const { stop } = await startDevServer(true)
    stop()
    await startDevServer(false)
    expect(getConsolePipeUrl()).toBeNull()
  })

  it('is not used when a dev server with HTTP starts before the connection is there', async () => {
    const { stop, ready } = setupDevServer(true)
    stop()
    await startDevServer(false)
    await ready

    expect(getConsolePipeUrl()).toBeNull()
  })

  it('is not used when console piping is disabled', async () => {
    await startDevServer(true, false)
    expect(getConsolePipeUrl()).toBeNull()
  })
})
