import { describe, expect, it, vi } from 'vitest'
import { devtools } from '../src/plugin'

const SSE = '/__tsd/console-pipe/sse'

// Runs a request through the middlewares, without starting the event bus
async function getResponse(
  headers: Record<string, string>,
  server: Record<string, unknown> = {},
) {
  const middlewares: Array<(req: any, res: any, next: () => void) => void> = []
  const plugin = devtools({
    eventBusConfig: { enabled: false, allowedHosts: ['bus.test'] },
  }).find(({ name }) => name === '@tanstack/devtools:custom-server')!
  await (plugin.configureServer as (server: unknown) => Promise<void>)({
    config: { server },
    middlewares: { use: (fn: any) => middlewares.push(fn) },
  })

  const req = { url: SSE, method: 'GET', headers, socket: {}, on: () => {} }
  const res = {
    statusCode: 200,
    setHeader: vi.fn<(name: string, value: string) => void>(),
    flushHeaders: () => {},
    end: () => {},
  }
  const run = (index: number): void =>
    middlewares[index]?.(req, res, () => run(index + 1))
  run(0)
  return res
}

describe('access to the __tsd endpoints', () => {
  it('should not let every origin read server logs', async () => {
    const res = await getResponse({ host: 'localhost:5173' })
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

  it('should refuse another website without the event bus', async () => {
    const res = await getResponse(
      { host: 'localhost:5173', origin: 'https://other.test' },
      { cors: true },
    )
    expect(res.statusCode).toBe(403)
  })

  it.each([
    [{ host: 'bus.test' }, {}],
    [{ host: 'dev.test' }, { host: 'dev.test' }],
    [{ host: 'vite.test' }, { allowedHosts: ['vite.test'] }],
    [
      { host: 'localhost:5173', origin: 'https://vite.test' },
      { cors: { origin: 'https://vite.test' } },
    ],
    // Names keep their origins if another setting allows every host
    [
      { host: 'localhost:5173', origin: 'https://bus.test' },
      { allowedHosts: true },
    ],
  ])('should allow %o with %o', async (headers, server) => {
    const res = await getResponse(headers, server)
    expect(res.statusCode).toBe(200)
  })

  it('should not allow every origin with `allowedHosts: true`', async () => {
    const res = await getResponse(
      { host: 'any.test', origin: 'https://any.test' },
      { allowedHosts: true },
    )
    expect(res.statusCode).toBe(403)
  })
})
