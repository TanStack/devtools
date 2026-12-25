import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { devtools } from '../src/plugin'
import type { Plugin } from 'vite'

let capturedOnConsolePipe: ((entries: Array<any>) => void) | undefined

vi.mock(import('@tanstack/devtools-bundler-core'), async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    handleDevToolsRequest: vi.fn<typeof actual.handleDevToolsRequest>(
      (_req: any, _res: any, _next: any, handlers: any) => {
        if (typeof handlers === 'object' && handlers?.onConsolePipe) {
          capturedOnConsolePipe = handlers.onConsolePipe
        }
      },
    ),
  }
})

// Helper to find a plugin by name from the array returned by devtools()
function findPlugin(plugins: Array<Plugin>, name: string): Plugin | undefined {
  return plugins.find((p) => p.name === name)
}

// Helper to call a plugin's transform handler directly, without its filter
function getTransform(plugin: Plugin) {
  const hook = plugin.transform
  const handler = typeof hook === 'function' ? hook : hook?.handler
  return handler as unknown as (code: string, id: string) => string | undefined
}

const CONNECTION_IMPORT = `import { __TANSTACK_DEVTOOLS_PORT__, __TANSTACK_DEVTOOLS_HOST__, __TANSTACK_DEVTOOLS_PROTOCOL__ } from 'virtual:tanstack-devtools-connection'`

// Helper to load the virtual module that exports the bus connection
function loadConnection(plugin: Plugin) {
  type IdHook = { handler: (id: string) => string | undefined }
  const { handler: resolveId } = plugin.resolveId as unknown as IdHook
  const { handler: load } = plugin.load as unknown as IdHook
  return load(resolveId('virtual:tanstack-devtools-connection')!)
}

// Helper to create a mock Vite server
function createMockServer(
  options: {
    https?: boolean | object
    host?: string | boolean
    port?: number
    httpServer?: any
  } = {},
) {
  return {
    config: {
      server: {
        https: options.https ?? false,
        host: options.host ?? 'localhost',
        port: options.port ?? 5173,
      },
      mode: 'development',
    },
    httpServer: options.httpServer ?? {
      on: vi.fn<(event: string, listener: () => void) => void>(),
      address: vi.fn<() => { port: number }>().mockReturnValue({ port: 5173 }),
    },
    middlewares: {
      use: vi.fn<(handler: unknown) => void>(),
    },
  }
}

describe('devtools plugin', () => {
  describe('connection-injection plugin', () => {
    let connectionPlugin: Plugin

    beforeEach(() => {
      const plugins = devtools({
        eventBusConfig: { enabled: false }, // Disable server bus for unit test
      })
      const found = findPlugin(
        plugins,
        '@tanstack/devtools:connection-injection',
      )
      if (!found) {
        throw new Error('connection-injection plugin not found')
      }
      connectionPlugin = found
    })

    it('should exist in the plugins array', () => {
      const plugins = devtools()
      const plugin = findPlugin(
        plugins,
        '@tanstack/devtools:connection-injection',
      )
      expect(plugin).toBeDefined()
    })

    it('should only apply in development mode with serve command', () => {
      const apply = connectionPlugin.apply as (config: any, env: any) => boolean
      expect(apply({ mode: 'development' }, { command: 'serve' })).toBe(true)
      expect(apply({ mode: 'production' }, { command: 'serve' })).toBe(false)
      expect(apply({ mode: 'development' }, { command: 'build' })).toBe(false)
    })

    it.each([
      '__TANSTACK_DEVTOOLS_PORT__',
      '__TANSTACK_DEVTOOLS_HOST__',
      '__TANSTACK_DEVTOOLS_PROTOCOL__',
    ])('should import the connection in modules that use %s', (placeholder) => {
      const transform = getTransform(connectionPlugin)
      const code = `const value = ${placeholder}`
      expect(
        transform(code, 'node_modules/@tanstack/event-bus/dist/client.js'),
      ).toBe(`${code}\n${CONNECTION_IMPORT}`)
    })

    it('should import the connection only once when devtools() is registered twice', () => {
      const id = 'node_modules/@tanstack/event-bus/dist/client.js'
      const other = findPlugin(
        devtools(),
        '@tanstack/devtools:connection-injection',
      )!
      const code = getTransform(connectionPlugin)(
        'const port = __TANSTACK_DEVTOOLS_PORT__',
        id,
      )!
      expect(code).toContain(CONNECTION_IMPORT)
      expect(getTransform(other)(code, id)).toBeUndefined()
    })

    it('should export the default connection when the bus is not started', () => {
      expect(loadConnection(connectionPlugin)).toBe(
        [
          'export const __TANSTACK_DEVTOOLS_PORT__ = 4206',
          'export const __TANSTACK_DEVTOOLS_HOST__ = "localhost"',
          'export const __TANSTACK_DEVTOOLS_PROTOCOL__ = "http"',
        ].join('\n'),
      )
    })

    it('should return undefined for code without any placeholders', () => {
      const transform = getTransform(connectionPlugin)
      const result = transform(
        'const x = 42',
        'node_modules/@tanstack/event-bus/dist/client.js',
      )
      expect(result).toBeUndefined()
    })

    it('should import the connection in Vite pre-bundled dependency chunks', () => {
      const configResolved = connectionPlugin.configResolved as (config: {
        cacheDir: string
      }) => void
      configResolved({ cacheDir: '/app/node_modules/.vite' })
      const transform = getTransform(connectionPlugin)
      const result = transform(
        'const port = __TANSTACK_DEVTOOLS_PORT__',
        '/app/node_modules/.vite/deps/BRS44MK7-KeTQTbh5.js?v=1a2b3c',
      )
      expect(result).toBe(
        `const port = __TANSTACK_DEVTOOLS_PORT__\n${CONNECTION_IMPORT}`,
      )
    })

    it('should return undefined for non-tanstack module IDs', () => {
      const transform = getTransform(connectionPlugin)
      const result = transform(
        'const port = __TANSTACK_DEVTOOLS_PORT__',
        'node_modules/some-other-package/index.js',
      )
      expect(result).toBeUndefined()
    })
  })

  describe('configureServer - HTTPS detection', () => {
    it('should set protocol to https when server.https is truthy', async () => {
      const plugins = devtools({
        eventBusConfig: { enabled: true, port: 0 },
      })
      const customServerPlugin = findPlugin(
        plugins,
        '@tanstack/devtools:custom-server',
      )
      const connectionPlugin = findPlugin(
        plugins,
        '@tanstack/devtools:connection-injection',
      )

      expect(customServerPlugin).toBeDefined()
      expect(connectionPlugin).toBeDefined()

      const mockHttpServer = {
        on: vi.fn<(event: string, listener: () => void) => void>(),
        address: vi
          .fn<() => { port: number }>()
          .mockReturnValue({ port: 5173 }),
        listenerCount: vi.fn<(event: string) => number>().mockReturnValue(0),
      }

      const server = createMockServer({
        https: { key: 'fake-key', cert: 'fake-cert' },
        host: 'localhost',
        port: 5173,
        httpServer: mockHttpServer,
      })

      // Call configureServer to trigger HTTPS detection
      const configureServer = customServerPlugin!.configureServer as (
        server: any,
      ) => Promise<void>
      await configureServer(server)

      expect(loadConnection(connectionPlugin!)).toContain(
        '__TANSTACK_DEVTOOLS_PROTOCOL__ = "https"',
      )
    })

    it('should set protocol to http when server.https is falsy', async () => {
      const plugins = devtools({
        eventBusConfig: { enabled: true, port: 0 },
      })
      const customServerPlugin = findPlugin(
        plugins,
        '@tanstack/devtools:custom-server',
      )
      const connectionPlugin = findPlugin(
        plugins,
        '@tanstack/devtools:connection-injection',
      )

      const server = createMockServer({
        https: false,
        port: 5173,
      })

      const configureServer = customServerPlugin!.configureServer as (
        server: any,
      ) => Promise<void>
      await configureServer(server)

      expect(loadConnection(connectionPlugin!)).toContain(
        '__TANSTACK_DEVTOOLS_PROTOCOL__ = "http"',
      )
    })

    it('should use server host config for host placeholder', async () => {
      const plugins = devtools({
        eventBusConfig: { enabled: true, port: 0 },
      })
      const customServerPlugin = findPlugin(
        plugins,
        '@tanstack/devtools:custom-server',
      )
      const connectionPlugin = findPlugin(
        plugins,
        '@tanstack/devtools:connection-injection',
      )

      const server = createMockServer({
        host: 'my-custom-host.local',
        port: 5173,
      })

      const configureServer = customServerPlugin!.configureServer as (
        server: any,
      ) => Promise<void>
      await configureServer(server)

      expect(loadConnection(connectionPlugin!)).toContain(
        '__TANSTACK_DEVTOOLS_HOST__ = "my-custom-host.local"',
      )
    })

    it('should default host to localhost when server.host is boolean true', async () => {
      const plugins = devtools({
        eventBusConfig: { enabled: true, port: 0 },
      })
      const customServerPlugin = findPlugin(
        plugins,
        '@tanstack/devtools:custom-server',
      )
      const connectionPlugin = findPlugin(
        plugins,
        '@tanstack/devtools:connection-injection',
      )

      const server = createMockServer({
        host: true, // Vite uses `true` to mean "expose on all interfaces"
        port: 5173,
      })

      const configureServer = customServerPlugin!.configureServer as (
        server: any,
      ) => Promise<void>
      await configureServer(server)

      expect(loadConnection(connectionPlugin!)).toContain(
        '__TANSTACK_DEVTOOLS_HOST__ = "localhost"',
      )
    })
  })

  describe('configureServer - event bus start failure', () => {
    it('should report the error and still configure the server', async () => {
      vi.stubEnv('NODE_ENV', 'development')
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
      const plugins = devtools({ eventBusConfig: { port: 4777 } })
      // An address reserved for documentation, which no machine has
      const server = createMockServer({ host: '192.0.2.1', port: 5173 })

      try {
        const configureServer = findPlugin(
          plugins,
          '@tanstack/devtools:custom-server',
        )!.configureServer as (server: any) => Promise<void>
        await configureServer(server)

        expect(errorSpy).toHaveBeenCalledExactlyOnceWith(
          expect.stringContaining('event bus failed to start:'),
          expect.objectContaining({ code: 'EADDRNOTAVAIL' }),
        )
        expect(server.middlewares.use).toHaveBeenCalledWith(
          expect.any(Function),
        )
        expect(
          loadConnection(
            findPlugin(plugins, '@tanstack/devtools:connection-injection')!,
          ),
        ).toContain('__TANSTACK_DEVTOOLS_PORT__ = 4777')
      } finally {
        errorSpy.mockRestore()
        vi.unstubAllEnvs()
      }
    })
  })

  describe('configureServer - onConsolePipe uses pre-wrap console methods', () => {
    let originalLog: typeof console.log
    // Vitest 4 types a bare `vi.fn()` as a constructor too. Give the spy
    // the console.log signature so it can replace the live method.
    const createLogSpy = () => vi.fn<typeof console.log>(() => {})
    let beforeWrapSpy: ReturnType<typeof createLogSpy>
    let afterWrapSpy: ReturnType<typeof createLogSpy>

    beforeEach(async () => {
      capturedOnConsolePipe = undefined
      originalLog = console.log
      beforeWrapSpy = createLogSpy()
      afterWrapSpy = createLogSpy()

      console.log = beforeWrapSpy

      const plugins = devtools({ eventBusConfig: { enabled: false } })
      const customServerPlugin = findPlugin(
        plugins,
        '@tanstack/devtools:custom-server',
      )!

      const server = {
        ...createMockServer(),
        middlewares: {
          use: vi.fn<(handler: any) => void>((handler) => {
            handler({ url: '/not-a-tsd-route', socket: {} }, {}, vi.fn())
          }),
        },
      }

      const configureServer = customServerPlugin.configureServer as (
        server: any,
      ) => Promise<void>
      await configureServer(server)

      console.log = afterWrapSpy
    })

    afterEach(() => {
      console.log = originalLog
      capturedOnConsolePipe = undefined
    })

    it('uses the captured original method directly for a known level', () => {
      expect(capturedOnConsolePipe).toBeDefined()
      beforeWrapSpy.mockClear()
      afterWrapSpy.mockClear()

      capturedOnConsolePipe!([
        { level: 'log', args: ['test message'], timestamp: Date.now() },
      ])

      expect(beforeWrapSpy).toHaveBeenCalledTimes(1)
      expect(afterWrapSpy).not.toHaveBeenCalled()
    })

    it('falls back to captured originalConsole.log for an unknown level, not the live console.log', () => {
      expect(capturedOnConsolePipe).toBeDefined()
      beforeWrapSpy.mockClear()
      afterWrapSpy.mockClear()

      // 'trace' is not in consolePipingLevels so originalConsole['trace'] is
      // undefined and the fallback branch is taken.
      capturedOnConsolePipe!([
        { level: 'trace', args: ['test message'], timestamp: Date.now() },
      ])

      expect(beforeWrapSpy).toHaveBeenCalledTimes(1)
      expect(afterWrapSpy).not.toHaveBeenCalled()
    })
  })

  describe('plugin array', () => {
    it('should return an array of plugins', () => {
      const plugins = devtools()
      expect(Array.isArray(plugins)).toBe(true)
      expect(plugins.length).toBeGreaterThan(0)
    })

    it('should not contain old port-injection plugin name', () => {
      const plugins = devtools()
      const oldPlugin = findPlugin(plugins, '@tanstack/devtools:port-injection')
      expect(oldPlugin).toBeUndefined()
    })

    it('should contain connection-injection plugin', () => {
      const plugins = devtools()
      const plugin = findPlugin(
        plugins,
        '@tanstack/devtools:connection-injection',
      )
      expect(plugin).toBeDefined()
    })

    it('runs better-console-logs before console-pipe-transform', () => {
      // Both plugins are enforce: 'pre' and run in array order. console-pipe
      // prepends a multi-line IIFE to root entry files; if better-console-logs
      // ran after, its AST line numbers would be shifted past the end of the
      // user's file and "Go to Source" links would miss the actual source.
      const plugins = devtools()
      const names = plugins.map((p) => p.name)
      const betterLogsIdx = names.indexOf(
        '@tanstack/devtools:better-console-logs',
      )
      const pipeIdx = names.indexOf('@tanstack/devtools:console-pipe-transform')
      expect(betterLogsIdx).toBeGreaterThanOrEqual(0)
      expect(pipeIdx).toBeGreaterThanOrEqual(0)
      expect(betterLogsIdx).toBeLessThan(pipeIdx)
    })
  })

  describe('runtime-bridge plugin', () => {
    it('devtools() includes the runtime-bridge plugin', () => {
      const plugins = devtools()
      const names = plugins.map((p) => p.name)
      expect(names).toContain('@tanstack/devtools:runtime-bridge')
    })

    it('runtime-bridge transform injects in a server environment', () => {
      const plugin = devtools().find(
        (p) => p.name === '@tanstack/devtools:runtime-bridge',
      )!
      // emulate Vite's per-environment plugin context
      const ctx = { environment: { name: 'ssr' } }
      const handler =
        typeof plugin.transform === 'function'
          ? plugin.transform
          : (plugin.transform as any).handler
      const out = handler.call(
        ctx,
        'class EventClient {}',
        '/x/node_modules/@tanstack/devtools-event-client/dist/esm/index.js',
      )
      expect(out).toBeDefined()
      expect(String(out)).toContain('__tsdRuntimeBridge')
    })

    it('runtime-bridge transform skips the client environment', () => {
      const plugin = devtools().find(
        (p) => p.name === '@tanstack/devtools:runtime-bridge',
      )!
      const ctx = { environment: { name: 'client' } }
      const handler =
        typeof plugin.transform === 'function'
          ? plugin.transform
          : (plugin.transform as any).handler
      const out = handler.call(
        ctx,
        'class EventClient {}',
        '/x/node_modules/@tanstack/devtools-event-client/dist/esm/index.js',
      )
      expect(out).toBeUndefined()
    })
  })
})
