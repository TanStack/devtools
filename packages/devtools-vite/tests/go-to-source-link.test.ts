// @vitest-environment node

import { describe, expect, it } from 'vitest'
import { devtools } from '../src/plugin'
import type { Plugin } from 'vite'

// Runs `configureServer` and returns a function that reads the origin of the
// "Go to Source" link, and one that sends a request through the middlewares.
async function setup(server: { https?: object; middlewareMode?: boolean }) {
  const plugins: Array<Plugin> = devtools({
    eventBusConfig: { enabled: false },
  })
  const find = (name: string) => plugins.find((p) => p.name === name)!
  const middlewares: Array<(req: any, res: any, next: () => void) => void> = []

  const configureServer = find('@tanstack/devtools:custom-server')
    .configureServer as unknown as (server: unknown) => Promise<void>
  await configureServer({
    config: { server: { port: 5173, ...server } },
    httpServer: null,
    middlewares: { use: (fn: any) => middlewares.push(fn) },
  })

  const { handler } = find('@tanstack/devtools:better-console-logs')
    .transform as unknown as {
    handler: (code: string, id: string) => { code: string }
  }
  return {
    linkOrigin: () =>
      /Go to Source: (.*?)\/__tsd\/open-source/.exec(
        handler('console.log(1)', '/src/a.ts').code,
      )![1],
    request: (socket: { localPort?: number; encrypted?: boolean }) =>
      middlewares.forEach((fn) => fn({ url: '/', socket }, {}, () => {})),
  }
}

describe('"Go to Source" link in console logs', () => {
  it.each([
    ['https', { https: {} }],
    ['http', { https: undefined }],
  ])(
    'should use %s like the Vite server before the first request',
    async (protocol, server) => {
      const { linkOrigin } = await setup(server)

      expect(linkOrigin()).toBe(`${protocol}://localhost:5173`)
    },
  )

  it('should use the protocol and port of the parent server in middleware mode', async () => {
    const { linkOrigin, request } = await setup({ middlewareMode: true })

    request({ localPort: 3000, encrypted: true })
    expect(linkOrigin()).toBe('https://localhost:3000')

    request({ localPort: 3000 })
    expect(linkOrigin()).toBe('http://localhost:3000')
  })

  it('should keep the protocol when a request has no real socket', async () => {
    const { linkOrigin, request } = await setup({ https: {} })

    request({})
    expect(linkOrigin()).toBe('https://localhost:5173')
  })
})
