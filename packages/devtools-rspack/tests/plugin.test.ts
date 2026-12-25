// @vitest-environment node

import { EventEmitter } from 'node:events'
import {
  getConsolePipeUrl,
  getDevServerOrigin,
} from '@tanstack/devtools-bundler-core'
import { describe, expect, it, vi } from 'vitest'
import { TanStackDevtoolsRspackPlugin } from '../src/plugin'

function mockCompiler(mode: 'development' | 'production') {
  return {
    options: {
      mode,
      module: { rules: [] as Array<any> },
      devServer: {} as any,
      target: 'web',
    },
    hooks: {
      beforeCompile: {
        tapPromise: vi.fn<(name: string, fn: () => Promise<void>) => void>(),
      },
      watchRun: {
        tapPromise: vi.fn<(name: string, fn: () => Promise<void>) => void>(),
      },
      done: { tap: vi.fn<(name: string, fn: () => void) => void>() },
    },
  }
}

describe('TanStackDevtoolsRspackPlugin', () => {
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

    expect(c.options.module.rules).toHaveLength(2)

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
})

describe('console pipe server', () => {
  async function startDevServer(type: string, enabled = true) {
    const c = mockCompiler('development')
    new TanStackDevtoolsRspackPlugin({
      eventBusConfig: { enabled: false },
      consolePiping: { enabled },
    }).apply(c as any)
    const httpServer = new EventEmitter()
    const [middleware] = c.options.devServer.setupMiddlewares([], {
      options: { port: 3100, server: { type } },
      server: httpServer,
    })
    // Rspack waits for this before the loader runs.
    await c.hooks.beforeCompile.tapPromise.mock.calls[0]![1]()
    return { httpServer, middleware: middleware.middleware }
  }

  function sendServerLog(url: string) {
    return fetch(`${url}/__tsd/console-pipe/server`, {
      method: 'POST',
      body: JSON.stringify({
        entries: [{ level: 'log', args: ['hello'], timestamp: 1 }],
      }),
    })
  }

  it.each(['https', 'http2'])(
    'sends server logs to the browser with %s',
    async (type) => {
      const { httpServer, middleware } = await startDevServer(type)
      const url = getConsolePipeUrl()
      expect(url).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/)

      const browser = {
        setHeader: () => {},
        write: vi.fn<(data: string) => void>(),
      }
      middleware(
        Object.assign(new EventEmitter(), {
          method: 'GET',
          url: '/__tsd/console-pipe/sse',
        }),
        browser,
        () => {},
      )
      await sendServerLog(url!)
      expect(browser.write).toHaveBeenCalledExactlyOnceWith(
        'data: {"entries":[{"level":"log","args":["hello"],"source":"server","timestamp":1}]}\n\n',
      )

      httpServer.emit('close')
      await sendServerLog(url!)
      expect(browser.write).toHaveBeenCalledTimes(1)
    },
  )

  it('keeps its URL when the dev server restarts', async () => {
    const { httpServer } = await startDevServer('https')
    const url = getConsolePipeUrl()
    httpServer.emit('close')
    await startDevServer('https')
    expect(url).not.toBeNull()
    expect(getConsolePipeUrl()).toBe(url)
  })

  it('is not used with HTTP', async () => {
    const { httpServer } = await startDevServer('https')
    httpServer.emit('close')
    await startDevServer('http')
    expect(getConsolePipeUrl()).toBeNull()
  })

  it('is not used when console piping is disabled', async () => {
    await startDevServer('https', false)
    expect(getConsolePipeUrl()).toBeNull()
  })
})
