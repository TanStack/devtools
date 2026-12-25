import { ServerEventBus } from '@tanstack/devtools-event-bus/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { devtools } from '../src/plugin'
import type { TanStackDevtoolsViteConfig } from '../src/plugin'

vi.mock(import('@tanstack/devtools-event-bus/server'), async (original) => ({
  ...(await original()),
  ServerEventBus: vi.fn<any>(function (this: any) {
    this.start = () => Promise.resolve(4206)
  }) as any,
}))

async function getBusConfig(
  server: Record<string, unknown>,
  eventBusConfig?: TanStackDevtoolsViteConfig['eventBusConfig'],
) {
  const plugin = devtools({ eventBusConfig }).find(
    ({ name }) => name === '@tanstack/devtools:custom-server',
  )!
  await (plugin.configureServer as (server: unknown) => Promise<void>)({
    config: { server },
    middlewares: { use: () => {} },
  })
  return vi.mocked(ServerEventBus).mock.calls[0]![0]!
}

describe('event bus access', () => {
  beforeEach(() => {
    vi.mocked(ServerEventBus).mockClear()
  })

  it('should add the hosts and origins of the dev server to the configured ones', async () => {
    const config = await getBusConfig(
      {
        allowedHosts: ['.vite.test'],
        cors: { origin: ['https://vite.test', /vite/] },
      },
      { allowedHosts: ['bus.test'], allowedOrigins: ['https://bus.test'] },
    )
    expect(config.allowedHosts).toStrictEqual(['bus.test', '.vite.test'])
    expect(config.allowedOrigins).toStrictEqual([
      'https://bus.test',
      'https://vite.test',
      /vite/,
    ])
  })

  it('should accept a single CORS origin', async () => {
    const config = await getBusConfig({ cors: { origin: 'https://vite.test' } })
    expect(config.allowedOrigins).toStrictEqual(['https://vite.test'])
  })

  it.each([true, false, undefined, {}, { origin: true }, { origin: () => {} }])(
    'should not allow origins that %o does not list',
    async (cors) => {
      const config = await getBusConfig({ cors })
      expect(config.allowedOrigins).toStrictEqual([])
    },
  )

  it("should pass on 'allowedHosts: true'", async () => {
    const config = await getBusConfig({ allowedHosts: true })
    expect(config.allowedHosts).toBe(true)
    expect(config.allowedOrigins).toStrictEqual([])
  })

  it.each([
    [true, ['.named.test']],
    [['.named.test'], true],
  ] as const)(
    'should keep the origins of named hosts for %o and %o',
    async (devServerHosts, busHosts) => {
      const config = await getBusConfig(
        { allowedHosts: devServerHosts },
        { allowedHosts: busHosts as true | Array<string> },
      )
      expect(config.allowedHosts).toBe(true)
      const isAllowed = (origin: string) =>
        config.allowedOrigins!.some((entry) => origin.match(entry))
      expect(isAllowed('https://app.named.test')).toBe(true)
      expect(isAllowed('https://other.example')).toBe(false)
    },
  )
})
