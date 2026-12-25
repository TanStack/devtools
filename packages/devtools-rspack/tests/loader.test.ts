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

  it('replaces connection placeholders', () => {
    const code =
      'const p = __TANSTACK_DEVTOOLS_PORT__; const h = __TANSTACK_DEVTOOLS_HOST__'
    const out = runPipeline(
      code,
      '/proj/node_modules/@tanstack/devtools/x.js',
      dev({ connection: { port: 9000, host: 'localhost', protocol: 'http' } }),
    )
    expect(out).toContain('9000')
    expect(out).toContain('"localhost"')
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

  it('console-pipe SSR target uses the dev-server origin, not the event bus', () => {
    const out = runPipeline(
      'createRoot(document.getElementById("root"))',
      '/proj/src/main.tsx',
      dev({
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
})

describe('console pipe URL', () => {
  const load = (source: string) => {
    const cacheable = vi.fn<(flag?: boolean) => void>()
    const result = tanstackDevtoolsLoader.call(
      { resourcePath: '/proj/src/a.ts', mode: 'development', cacheable },
      source,
    )
    return { cacheable, result }
  }

  afterEach(() => {
    setConsolePipeUrl(null)
  })

  it('is injected instead of the dev server and never cached', () => {
    setConsolePipeUrl('http://127.0.0.1:60237')
    const { cacheable, result } = load('hydrateRoot()')
    expect(result).toContain('VITE_SERVER_URL = "http://127.0.0.1:60237"')
    expect(cacheable).toHaveBeenCalledExactlyOnceWith(false)
  })

  it('keeps caching modules it is not injected into', () => {
    setConsolePipeUrl('http://127.0.0.1:60237')
    expect(load('export const a = 1').cacheable).not.toHaveBeenCalled()
  })

  it('keeps caching entry files without it', () => {
    const { cacheable, result } = load('hydrateRoot()')
    expect(result).toContain('__tsdConsolePipe')
    expect(cacheable).not.toHaveBeenCalled()
  })
})
