import { ServerEventBus } from '@tanstack/devtools-event-bus/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { TanStackDevtoolsRspackPlugin } from '../src/plugin'

vi.mock(import('@tanstack/devtools-event-bus/server'), async (original) => ({
  ...(await original()),
  ServerEventBus: vi.fn<any>(function (this: any) {
    this.start = () => Promise.resolve(4206)
  }) as any,
}))

function getBusConfig(
  devServer: Record<string, unknown>,
  allowedHosts?: Array<string>,
) {
  const compiler = {
    options: { mode: 'development', devServer: {} as any },
    webpack: {
      EntryPlugin: class {
        apply() {}
      },
    },
    hooks: {
      beforeCompile: { tap: () => {}, tapPromise: () => {} },
      done: { tap: () => {} },
    },
  }
  new TanStackDevtoolsRspackPlugin({ eventBusConfig: { allowedHosts } }).apply(
    compiler,
  )
  compiler.options.devServer.setupMiddlewares([], { options: devServer })
  return vi.mocked(ServerEventBus).mock.calls[0]![0]!
}

const getAllowedHosts = (...args: Parameters<typeof getBusConfig>) =>
  getBusConfig(...args).allowedHosts

describe('event bus access', () => {
  beforeEach(() => {
    vi.mocked(ServerEventBus).mockClear()
  })

  it('should add the hosts of the dev server to the configured ones', () => {
    expect(
      getAllowedHosts({ allowedHosts: ['.dev.test'], host: 'dev.local' }, [
        'bus.test',
      ]),
    ).toStrictEqual(['bus.test', '.dev.test', 'dev.local'])
  })

  it.each(['auto', undefined])('should add no hosts for %s', (allowedHosts) => {
    expect(getAllowedHosts({ allowedHosts })).toStrictEqual([])
  })

  it("should allow every host but no more origins for 'all'", () => {
    const config = getBusConfig({ allowedHosts: 'all' })
    expect(config.allowedHosts).toBe(true)
    expect(config.allowedOrigins).toStrictEqual([])
  })

  it("should keep the origins of named hosts for 'all'", () => {
    const { allowedOrigins } = getBusConfig(
      {
        allowedHosts: 'all',
        host: 'dev.local',
        client: { webSocketURL: { hostname: 'ws.test' } },
      },
      ['bus.test'],
    )
    const isAllowed = (origin: string) =>
      allowedOrigins!.some((entry) => origin.match(entry))
    expect(isAllowed('https://bus.test')).toBe(true)
    expect(isAllowed('http://dev.local:3000')).toBe(true)
    expect(isAllowed('https://ws.test')).toBe(true)
    expect(isAllowed('https://other.example')).toBe(false)
  })

  it.each(['auto', undefined, '.dev.test'])(
    "should add the host of 'client.webSocketURL' for %o",
    (allowedHosts) => {
      for (const webSocketURL of [
        { hostname: 'ws.test' },
        'wss://ws.test:8080/ws',
      ]) {
        vi.mocked(ServerEventBus).mockClear()
        expect(
          getAllowedHosts({ allowedHosts, client: { webSocketURL } }),
        ).toContain('ws.test')
      }
    },
  )

  it.each([false, {}, { webSocketURL: {} }, { webSocketURL: 'not a url' }])(
    'should add no hosts for the client %o',
    (client) => {
      expect(getAllowedHosts({ client })).toStrictEqual([])
    },
  )
})
