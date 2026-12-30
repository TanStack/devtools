import { createRequire } from 'node:module'
import { setConsolePipeUrl } from '@tanstack/devtools-bundler-core'
import { afterEach, describe, expect, it, vi } from 'vitest'
import tanstackDevtoolsLoader, { runPipeline } from '../src/loader'

const dev = (over = {}) => ({
  mode: 'development' as const,
  config: {
    injectSource: { enabled: true },
    enhancedLogs: { enabled: true },
    consolePiping: { enabled: true },
    removeDevtoolsOnBuild: true,
  },
  connection: { port: 4206, host: 'localhost', protocol: 'http' as const },
  target: 'web',
  ...over,
})

const CONSOLE_PIPE_ENTRY =
  '/proj/node_modules/@tanstack/devtools-rspack/dist/esm/console-pipe-entry.js'

describe('runPipeline', () => {
  it('injects data-tsd-source into JSX in dev', () => {
    const out = runPipeline(
      'const A = () => <div>hi</div>',
      '/proj/src/a.tsx',
      dev(),
    )
    expect(out).toContain('data-tsd-source')
  })

  it('enhances console.* calls in dev', () => {
    const out = runPipeline('console.log("x")', '/proj/src/b.ts', dev())
    expect(out).not.toBe('console.log("x")') // enhanced with source location
  })

  it.each([
    '/proj/node_modules/@tanstack/devtools/x.js',
    'C:\\proj\\node_modules\\@tanstack\\devtools\\x.js',
    // The workspace link in this repository
    createRequire(import.meta.url).resolve(
      '@tanstack/devtools-event-bus/client',
    ),
  ])('replaces connection placeholders in %s', (id) => {
    const code =
      'const p = __TANSTACK_DEVTOOLS_PORT__; const h = __TANSTACK_DEVTOOLS_HOST__'
    const out = runPipeline(
      code,
      id,
      dev({ connection: { port: 9000, host: 'localhost', protocol: 'http' } }),
    )
    expect(out).toContain('9000')
    expect(out).toContain('"localhost"')
  })

  it("leaves another package in a directory named 'event-bus' untouched", () => {
    const code = 'export const token = "__TANSTACK_DEVTOOLS_HOST__"'
    const id = '/proj/packages/event-bus/src/index.js'
    expect(runPipeline(code, id, dev())).toBe(code)
  })

  it('strips devtools code in production builds', () => {
    const code =
      'import { TanStackDevtools } from "@tanstack/react-devtools"\nconst App = () => <TanStackDevtools />'
    const out = runPipeline(code, '/proj/src/main.tsx', {
      ...dev(),
      mode: 'production',
    })
    expect(out).not.toContain('TanStackDevtools')
    expect(out).not.toContain('@tanstack/react-devtools')
  })

  it('leaves node_modules untouched for source injection', () => {
    const code = 'const A = () => <div>hi</div>'
    const out = runPipeline(code, '/proj/node_modules/pkg/a.tsx', dev())
    expect(out).not.toContain('data-tsd-source')
  })

  // Port-routing regression tests: the `/__tsd/*` endpoints are mounted on the
  // DEV SERVER, so enhanced-log / console-pipe URLs must target the dev-server
  // origin, while the `__TANSTACK_DEVTOOLS_*` placeholders must use the
  // event-bus connection. These must fail if the two ports were ever crossed.
  it('enhanced-log URL uses the dev-server port, not the event-bus port', () => {
    const out = runPipeline(
      'console.log("x")',
      '/proj/src/b.ts',
      dev({
        devServer: { port: 8080, host: 'localhost', protocol: 'http' },
        connection: { port: 4206, host: 'localhost', protocol: 'http' },
      }),
    )
    expect(out).toContain('localhost:8080')
    expect(out).not.toContain('localhost:4206')
  })

  it.each(['http', 'https'] as const)(
    'enhanced-log URL uses the %s protocol of the dev server, not of the event bus',
    (protocol) => {
      const out = runPipeline(
        'console.log("x")',
        '/proj/src/b.ts',
        dev({
          devServer: { port: 8080, host: 'localhost', protocol },
          connection: {
            port: 4206,
            host: 'localhost',
            protocol: protocol === 'http' ? 'https' : 'http',
          },
        }),
      )
      expect(out).toContain(
        `Go to Source: ${protocol}://localhost:8080/__tsd/open-source`,
      )
    },
  )

  it('console-pipe SSR target uses the dev-server origin, not the event bus', () => {
    const out = runPipeline(
      'export {}',
      CONSOLE_PIPE_ENTRY,
      dev({
        isConsolePipeEntry: true,
        devServer: { port: 8080, host: 'localhost', protocol: 'http' },
        connection: { port: 4206, host: 'localhost', protocol: 'http' },
      }),
    )
    expect(out).toContain('localhost:8080')
    expect(out).not.toContain(':4206')
  })

  it('connection placeholders use the event-bus connection, not the dev-server origin', () => {
    const out = runPipeline(
      'const p = __TANSTACK_DEVTOOLS_PORT__',
      '/proj/node_modules/@tanstack/devtools/x.js',
      dev({
        devServer: { port: 8080, host: 'localhost', protocol: 'http' },
        connection: { port: 4206, host: 'localhost', protocol: 'http' },
      }),
    )
    expect(out).toContain('4206')
    expect(out).not.toContain('8080')
  })

  it('fills the console pipe entry', () => {
    const out = runPipeline(
      'export {}',
      CONSOLE_PIPE_ENTRY,
      dev({ isConsolePipeEntry: true }),
    )
    expect(out).toContain('__tsdConsolePipe')
  })

  it.each(['/proj/src/main.ts', '/proj/src/console-pipe-entry.ts'])(
    'leaves %s of the app alone',
    (id) => {
      const code = `import { createRoot } from 'react-dom/client'\ncreateRoot(el)`
      expect(runPipeline(code, id, dev())).toBe(code)
    },
  )
})

describe('tanstackDevtoolsLoader', () => {
  const load = (source: string, resourcePath: string) => {
    const cacheable = vi.fn<(flag?: boolean) => void>()
    const result = tanstackDevtoolsLoader.call(
      { resourcePath, mode: 'development', cacheable },
      source,
    )
    return { cacheable, result }
  }

  it.each([
    '__TANSTACK_DEVTOOLS_PORT__',
    '__TANSTACK_DEVTOOLS_HOST__',
    '__TANSTACK_DEVTOOLS_PROTOCOL__',
  ])('does not cache a module that contains %s', (placeholder) => {
    const { cacheable, result } = load(
      `const value = ${placeholder}`,
      '/proj/node_modules/@tanstack/devtools-event-bus/dist/client.js',
    )
    expect(result).not.toContain(placeholder)
    expect(cacheable).toHaveBeenCalledExactlyOnceWith(false)
  })

  it.each([
    [
      'const value = 1',
      '/proj/node_modules/@tanstack/devtools-event-bus/dist/client.js',
    ],
    ['const value = __TANSTACK_DEVTOOLS_PORT__', '/proj/src/a.ts'],
  ])('keeps caching %s in %s', (source, resourcePath) => {
    const { cacheable } = load(source, resourcePath)
    expect(cacheable).not.toHaveBeenCalled()
  })
})

describe('console pipe URL', () => {
  const load = (resourcePath: string) => {
    const cacheable = vi.fn<(flag?: boolean) => void>()
    const result = tanstackDevtoolsLoader.call(
      {
        resourcePath,
        mode: 'development',
        cacheable,
        getOptions: () => ({
          isConsolePipeEntry: resourcePath === CONSOLE_PIPE_ENTRY,
        }),
      },
      'export {}',
    )
    return { cacheable, result }
  }

  afterEach(() => {
    setConsolePipeUrl(null)
  })

  it('is injected instead of the dev server and never cached', () => {
    setConsolePipeUrl('http://127.0.0.1:60237')
    const { cacheable, result } = load(CONSOLE_PIPE_ENTRY)
    expect(result).toContain('VITE_SERVER_URL = "http://127.0.0.1:60237"')
    expect(cacheable).toHaveBeenCalledExactlyOnceWith(false)
  })

  it('keeps caching modules it is not injected into', () => {
    setConsolePipeUrl('http://127.0.0.1:60237')
    expect(load('/proj/src/a.ts').cacheable).not.toHaveBeenCalled()
  })

  it('keeps caching the entry without it', () => {
    const { cacheable, result } = load(CONSOLE_PIPE_ENTRY)
    expect(result).toContain('__tsdConsolePipe')
    expect(cacheable).not.toHaveBeenCalled()
  })
})
