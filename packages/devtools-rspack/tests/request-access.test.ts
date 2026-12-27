import { describe, expect, it, vi } from 'vitest'
import { TanStackDevtoolsRspackPlugin } from '../src/plugin'

// Sets up dev servers of one compiler, without starting the event bus. Each returned function runs a
// request through the middleware of its dev server.
function createSetup() {
  const compiler = {
    webpack: {
      EntryPlugin: class {
        apply() {}
      },
    },
    options: { mode: 'development', devServer: {} as any },
    hooks: {
      done: { tap: () => {} },
      beforeCompile: { tap: () => {}, tapPromise: () => {} },
    },
  }
  new TanStackDevtoolsRspackPlugin({
    eventBusConfig: { enabled: false, allowedHosts: ['bus.test'] },
  }).apply(compiler)

  return (devServer: Record<string, unknown>) => {
    const [{ middleware }] = compiler.options.devServer.setupMiddlewares([], {
      options: devServer,
    })
    return (headers: Record<string, string>) => {
      const res = {
        statusCode: 200,
        setHeader: vi.fn<(name: string, value: string) => void>(),
        end: () => {},
      }
      middleware(
        {
          url: '/__tsd/console-pipe/sse',
          method: 'GET',
          headers,
          on: () => {},
        },
        res,
        () => {},
      )
      return res
    }
  }
}

const getResponse = (
  headers: Record<string, string>,
  devServer: Record<string, unknown> = {},
) => createSetup()(devServer)(headers)

describe('access to the __tsd endpoints', () => {
  it('should not let every origin read server logs', () => {
    const res = getResponse({ host: 'localhost:8080' })
    expect(res.statusCode).toBe(200)
    expect(res.setHeader).toHaveBeenCalledWith(
      'Content-Type',
      'text/event-stream',
    )
    expect(res.setHeader).not.toHaveBeenCalledWith(
      'Access-Control-Allow-Origin',
      expect.anything(),
    )
  })

  it.each<Record<string, string>>([
    { host: 'localhost:8080', origin: 'https://other.test' },
    // The middleware runs before the host check of the dev server
    { host: 'other.test:8080' },
  ])('should refuse %o without the event bus', (headers) => {
    const res = getResponse(headers, {
      allowedHosts: 'auto',
    })
    expect(res.statusCode).toBe(403)
  })

  it.each([
    [{ host: 'bus.test' }, {}],
    [{ host: 'dev.test' }, { host: 'dev.test' }],
    [{ host: 'app.dev.test' }, { allowedHosts: ['.dev.test'] }],
    [{ host: 'any.test' }, { allowedHosts: 'all' }],
    [
      { host: 'app.ws.test' },
      { client: { webSocketURL: 'wss://app.ws.test/ws' } },
    ],
    // Names keep their origins if another setting allows every host
    [
      { host: 'localhost:8080', origin: 'https://bus.test' },
      { allowedHosts: 'all' },
    ],
  ])('should allow %o with %o', (headers, devServer) => {
    expect(getResponse(headers, devServer).statusCode).toBe(200)
  })

  it("should not allow every origin with `allowedHosts: 'all'`", () => {
    const res = getResponse(
      { host: 'any.test', origin: 'https://any.test' },
      { allowedHosts: 'all' },
    )
    expect(res.statusCode).toBe(403)
  })

  it('should use the settings of the dev server that got the request', () => {
    const headers = { host: 'dev.test' }
    const setup = createSetup()
    const first = setup({ allowedHosts: ['dev.test'] })
    const second = setup({})
    expect(first(headers).statusCode).toBe(200)
    expect(second(headers).statusCode).toBe(403)
  })
})
