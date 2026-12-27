import http, { createServer } from 'node:http'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { handleDevToolsRequest } from '../src/utils'
import type { AddressInfo } from 'node:net'
import type { AccessPolicy } from '@tanstack/devtools-event-bus/server'

const OPEN_SOURCE = `/__tsd/open-source?source=${encodeURIComponent('src/app.tsx:12:3')}`
const ENTRIES = JSON.stringify({ entries: [{ level: 'log', args: ['hi'] }] })

const handlers = {
  onOpenSource: vi.fn<(data: any) => void>(),
  onConsolePipe: vi.fn<(entries: Array<any>) => void>(),
  onServerConsolePipe: vi.fn<(entries: Array<any>) => void>(),
  onConsolePipeSSE: vi.fn<(res: http.ServerResponse) => void>((res) => {
    res.end('stream')
  }),
}
let accessPolicy: AccessPolicy | undefined
let server: http.Server

// `fetch` does not send a custom `Host` or `Sec-Fetch-*`
function request(
  path: string,
  headers: Record<string, string> = {},
  { method = 'GET', body }: { method?: string; body?: string } = {},
) {
  return new Promise<{ status: number; body: string }>((resolve, reject) => {
    const { port } = server.address() as AddressInfo
    http
      .request(
        {
          port,
          host: '127.0.0.1',
          path,
          method,
          headers: { host: `localhost:${port}`, ...headers },
        },
        async (res) => {
          let text = ''
          for await (const chunk of res) text += chunk
          resolve({ status: res.statusCode!, body: text })
        },
      )
      .on('error', reject)
      .end(body)
  })
}

const post = (path: string, headers?: Record<string, string>, body = ENTRIES) =>
  request(path, headers, { method: 'POST', body })

const crossSite = (dest: string, mode = 'navigate') => ({
  'sec-fetch-site': 'cross-site',
  'sec-fetch-mode': mode,
  'sec-fetch-dest': dest,
})

function expectNothingHandled() {
  for (const handler of Object.values(handlers)) {
    expect(handler).not.toHaveBeenCalled()
  }
}

describe('access to the __tsd endpoints', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    accessPolicy = undefined
    server = createServer((req, res) =>
      handleDevToolsRequest(
        req,
        res,
        () => {
          res.statusCode = 404
          res.end()
        },
        { ...handlers, accessPolicy },
      ),
    )
    await new Promise<void>((resolve) =>
      server.listen(0, '127.0.0.1', () => resolve()),
    )
  })

  afterEach(async () => {
    await new Promise((resolve) => server.close(resolve))
  })

  describe('requests from another website', () => {
    const origin = { origin: 'https://other.test' }

    it.each([
      ['/__tsd/console-pipe/sse', 'GET'],
      ['/__tsd/console-pipe', 'POST'],
      ['/__tsd/console-pipe/server', 'POST'],
      ['/__tsd/anything', 'POST'],
      [OPEN_SOURCE, 'POST'],
      [OPEN_SOURCE, 'GET'],
    ])('should refuse %s with %s', async (path, method) => {
      const body = method === 'POST' ? ENTRIES : undefined
      const { status } = await request(path, origin, { method, body })
      expect(status).toBe(403)
      expectNothingHandled()
    })

    it("should refuse the opaque origin 'null'", async () => {
      const { status } = await post(OPEN_SOURCE, { origin: 'null' })
      expect(status).toBe(403)
      expectNothingHandled()
    })

    it('should refuse a domain that points at this machine', async () => {
      const { status, body } = await request(OPEN_SOURCE, {
        host: 'other.test:5173',
      })
      expect(status).toBe(403)
      expect(body).toContain('host: other.test:5173')
      expectNothingHandled()
    })

    it.each([
      ['an image', crossSite('image', 'no-cors')],
      ['fetch', crossSite('empty', 'no-cors')],
      ['a frame', crossSite('iframe')],
    ])('should refuse to open a file for %s', async (_, headers) => {
      const { status } = await request(OPEN_SOURCE, headers)
      expect(status).toBe(403)
      expectNothingHandled()
    })

    it('should ask before opening a file for a link', async () => {
      const { status, body } = await request(OPEN_SOURCE, crossSite('document'))
      expect(status).toBe(200)
      expect(body).toContain('src/app.tsx:12:3')
      expect(body).toContain('<button')
      expectNothingHandled()
    })

    it('should not trust other subdomains of an allowed host', async () => {
      accessPolicy = {
        host: 'app.dev.test',
        allowedHosts: [],
        allowedOrigins: [],
      }
      const sameSite = (dest: string) => ({
        ...crossSite(dest),
        host: 'app.dev.test:5173',
        'sec-fetch-site': 'same-site',
      })
      const image = await request(OPEN_SOURCE, sameSite('image'))
      expect(image.status).toBe(403)
      const link = await request(OPEN_SOURCE, sameSite('document'))
      expect(link.status).toBe(200)
      expect(link.body).toContain('<button')
      expectNothingHandled()
    })

    it('should not trust a host that is not valid', async () => {
      accessPolicy = {
        host: 'localhost',
        allowedHosts: true,
        allowedOrigins: [],
      }
      const { status } = await request(OPEN_SOURCE, {
        host: '[',
        'sec-fetch-site': 'same-site',
      })
      expect(status).toBe(403)
      expectNothingHandled()
    })

    it('should escape the file name on the page that asks', async () => {
      const source = encodeURIComponent('<img src=x onerror=alert(1)>&lt;:1:1')
      const { body } = await request(
        `/__tsd/open-source?source=${source}`,
        crossSite('document'),
      )
      expect(body).not.toContain('<img')
      expect(body).toContain('&#60;img src=x onerror=alert(1)&#62;&#38;lt;:1:1')
    })

    it('should answer 400 for a link without a source', async () => {
      const { status } = await request(
        '/__tsd/open-source',
        crossSite('document'),
      )
      expect(status).toBe(400)
    })

    it('should refuse links to the other endpoints', async () => {
      const { status } = await request(
        '/__tsd/console-pipe/sse',
        crossSite('document'),
      )
      expect(status).toBe(403)
      expectNothingHandled()
    })
  })

  describe('allowed requests', () => {
    it.each([
      ['the same origin', { 'sec-fetch-site': 'same-origin' }],
      ['another port of localhost', { 'sec-fetch-site': 'same-site' }],
      [
        'another port of an IP address',
        { host: '[::1]:5173', 'sec-fetch-site': 'same-site' },
      ],
      ['the address bar', { 'sec-fetch-site': 'none' }],
      ['a browser without Sec-Fetch headers', {}],
      ['an IP address', { host: '192.168.0.10:5173' }],
    ])('should open a file for %s', async (_, headers) => {
      const { status } = await request(OPEN_SOURCE, headers)
      expect(status).toBe(200)
      expect(handlers.onOpenSource).toHaveBeenCalledTimes(1)
    })

    it('should open a file after the page that asks was confirmed', async () => {
      const { status } = await post(OPEN_SOURCE, {
        origin: `http://localhost:${(server.address() as AddressInfo).port}`,
        'sec-fetch-site': 'same-origin',
      })
      expect(status).toBe(200)
      expect(handlers.onOpenSource).toHaveBeenCalledTimes(1)
    })

    it('should accept server logs without an Origin', async () => {
      const { status } = await post('/__tsd/console-pipe/server')
      expect(status).toBe(200)
      expect(handlers.onServerConsolePipe).toHaveBeenCalledTimes(1)
    })

    it('should accept client logs from the page on an IP address', async () => {
      const { status } = await post('/__tsd/console-pipe', {
        host: '192.168.0.10:5173',
        origin: 'http://192.168.0.10:5173',
      })
      expect(status).toBe(200)
      expect(handlers.onConsolePipe).toHaveBeenCalledTimes(1)
    })

    it('should accept configured hosts and origins', async () => {
      accessPolicy = {
        host: 'localhost',
        allowedHosts: ['.tunnel.test'],
        allowedOrigins: ['https://my-app.test'],
      }
      const host = { host: 'a.tunnel.test' }
      expect((await request('/__tsd/console-pipe/sse', host)).status).toBe(200)
      const origin = { origin: 'https://my-app.test' }
      expect((await post('/__tsd/console-pipe', origin)).status).toBe(200)
    })
  })

  it('should not check requests to other paths', async () => {
    const { status } = await request('/src/app.tsx', {
      host: 'other.test',
      origin: 'https://other.test',
    })
    expect(status).toBe(404)
  })
})
