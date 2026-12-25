// @vitest-environment node

import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'vite'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { devtools } from '../src/plugin'
import type { AddressInfo } from 'node:net'
import type { DepOptimizationOptions } from 'vite'

const bus = vi.hoisted(() => ({ port: 0 }))

vi.mock(
  import('@tanstack/devtools-event-bus/server'),
  async (importOriginal) => {
    const actual = await importOriginal()
    return {
      ...actual,
      ServerEventBus: class extends actual.ServerEventBus {
        override start() {
          return Promise.resolve(bus.port)
        }
      },
    }
  },
)

const BUS_PACKAGE = '@tanstack/devtools-event-bus'

describe('connection-injection across dev server restarts', () => {
  let root: string

  beforeAll(() => {
    // The real path, as Vite resolves ids through symlinks such as macOS /var.
    root = realpathSync(mkdtempSync(join(tmpdir(), 'tsd-connection-')))
    const busDir = join(root, 'node_modules', BUS_PACKAGE)
    mkdirSync(busDir, { recursive: true })
    writeFileSync(
      join(busDir, 'package.json'),
      JSON.stringify({ name: BUS_PACKAGE, type: 'module', main: 'index.js' }),
    )
    writeFileSync(
      join(busDir, 'index.js'),
      `export const port = typeof __TANSTACK_DEVTOOLS_PORT__ !== 'undefined' ? __TANSTACK_DEVTOOLS_PORT__ : 'none'\n`,
    )
    const other = join(root, 'node_modules/other')
    mkdirSync(other)
    writeFileSync(join(other, 'package.json'), '{"name":"other"}')
    writeFileSync(join(other, 'index.js'), 'export const other = 1\n')
    // Vite hashes the lockfile into `?v=`.
    writeFileSync(join(root, 'package-lock.json'), '{}')
    writeFileSync(join(root, 'main.js'), `export * from '${BUS_PACKAGE}'\n`)
  })

  afterAll(() => {
    rmSync(root, { recursive: true, force: true })
  })

  // Starts a dev server whose bus runs on `port` and requests the dependency
  // and the module it imports, like a browser does.
  async function visit(port: number, optimizeDeps: DepOptimizationOptions) {
    bus.port = port
    const server = await createServer({
      root,
      mode: 'development',
      configFile: false,
      logLevel: 'silent',
      server: { host: '127.0.0.1', port: 0, ws: false },
      optimizeDeps: { noDiscovery: true, ...optimizeDeps },
      ssr: { noExternal: [BUS_PACKAGE] },
      plugins: [devtools({ consolePiping: { enabled: false } })],
    })
    try {
      await server.listen()
      const address = server.httpServer!.address() as AddressInfo
      const get = async (url: string) => {
        const response = await fetch(`http://127.0.0.1:${address.port}${url}`, {
          // The next server can get the same port, so do not keep the socket.
          headers: { connection: 'close' },
        })
        return {
          url,
          cacheControl: response.headers.get('cache-control'),
          code: await response.text(),
        }
      }
      const main = await get('/main.js')
      const dependency = await get(main.code.match(/from "([^"]+)"/)![1]!)
      const connection = await get(
        dependency.code.match(
          /from "([^"]*tanstack-devtools-connection)"/,
        )![1]!,
      )
      const ssr = await server.ssrLoadModule('/main.js')
      return { dependency, connection, ssrPort: ssr.port as unknown }
    } finally {
      await server.close()
    }
  }

  it.each([
    ['pre-bundled', { include: [BUS_PACKAGE] }],
    // Vite adds `?v=` to excluded dependencies only if it pre-bundles another.
    ['excluded', { include: ['other'], exclude: [BUS_PACKAGE] }],
  ])(
    'keeps the port out of a cached %s dependency',
    async (_, optimizeDeps) => {
      const before = await visit(51001, optimizeDeps)
      const after = await visit(51002, optimizeDeps)

      // The browser reuses the first response after the restart.
      expect(before.dependency.url).toContain('?v=')
      expect(before.dependency.cacheControl).toContain('immutable')
      expect(after.dependency).toStrictEqual(before.dependency)

      expect(after.connection.cacheControl).toBe('no-cache')
      expect(before.connection.code).toContain('51001')
      expect(after.connection.code).toContain('51002')
      expect(after.ssrPort).toBe(51002)
    },
  )
})
