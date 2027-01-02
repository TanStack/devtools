// @vitest-environment node

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { connectConsolePipeServer } from '../src/console-pipe-server'
import type { ConsolePipeConnection } from '../src/console-pipe-server'

const entries = [{ level: 'log', args: ['hello', { a: 1 }] }]

function post(url: string, init?: RequestInit) {
  return fetch(`${url}/__tsd/console-pipe/server`, {
    method: 'POST',
    body: JSON.stringify({ entries }),
    ...init,
  })
}

describe('connectConsolePipeServer', () => {
  const onServerConsolePipe = vi.fn<(entries: Array<any>) => void>()
  let connection: ConsolePipeConnection

  beforeEach(async () => {
    onServerConsolePipe.mockReset()
    connection = (await connectConsolePipeServer(onServerConsolePipe))!
  })

  afterEach(() => {
    connection.disconnect()
  })

  it('should pass on the posted entries', async () => {
    const response = await post(connection.url)

    expect(response.status).toBe(200)
    expect(onServerConsolePipe).toHaveBeenCalledExactlyOnceWith(entries)
  })

  it('should only listen on the loopback interface', () => {
    expect(connection.url).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/)
  })

  it('should refuse requests of web pages', async () => {
    const response = await post(connection.url, {
      headers: { origin: 'https://example.com' },
    })

    expect(response.status).toBe(403)
    expect(onServerConsolePipe).not.toHaveBeenCalled()
  })

  it.each([
    ['GET', '/__tsd/console-pipe/server'],
    ['POST', '/__tsd/console-pipe'],
    ['GET', '/__tsd/console-pipe/sse'],
    ['GET', '/__tsd/open-source?source=/src/app.tsx:1:1'],
  ])('should answer %s %s with 404', async (method, path) => {
    const response = await fetch(`${connection.url}${path}`, { method })

    expect(response.status).toBe(404)
    expect(onServerConsolePipe).not.toHaveBeenCalled()
  })

  it('should keep the URL when a dev server restarts', async () => {
    connection.disconnect()
    const restarted = vi.fn<(entries: Array<any>) => void>()
    const next = (await connectConsolePipeServer(restarted))!
    await post(connection.url)
    next.disconnect()

    expect(next.url).toBe(connection.url)
    expect(restarted).toHaveBeenCalledExactlyOnceWith(entries)
    expect(onServerConsolePipe).not.toHaveBeenCalled()
  })

  it('should use one server for dev servers that start at the same time', async () => {
    const urls = await Promise.all(
      [vi.fn<() => void>(), vi.fn<() => void>()].map(async (handler) => {
        const other = (await connectConsolePipeServer(handler))!
        other.disconnect()
        return other.url
      }),
    )

    expect(urls).toStrictEqual([connection.url, connection.url])
  })
})
