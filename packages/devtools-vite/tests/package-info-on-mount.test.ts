// @vitest-environment node

import {
  emitOutdatedDeps,
  readPackageJson,
} from '@tanstack/devtools-bundler-core'
import { devtoolsEventClient } from '@tanstack/devtools-client'
import { createServer } from 'vite'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { devtools } from '../src/plugin'
import type { OutdatedDeps } from '@tanstack/devtools-client'
import type { ViteDevServer } from 'vite'

// The event client does nothing outside development, and checks that on import.
vi.hoisted(() => {
  vi.stubEnv('NODE_ENV', 'development')
  // The plugin does not listen in CI.
  vi.stubEnv('CI', '')
})

vi.mock(import('@tanstack/devtools-bundler-core'), async (importOriginal) => ({
  ...(await importOriginal()),
  emitOutdatedDeps: vi.fn<typeof emitOutdatedDeps>(),
  readPackageJson: vi.fn<typeof readPackageJson>(),
}))

const before = { name: 'app', devDependencies: {} }
const after = { name: 'app', devDependencies: { 'some-package': '^1.0.0' } }

const outdated = (wanted: string): OutdatedDeps => ({
  'some-package': {
    current: '1.0.0',
    wanted,
    latest: wanted,
    dependent: 'app',
    location: 'node_modules/some-package',
  },
})

describe('package info sent to a mounted client', () => {
  let server: ViteDevServer | undefined

  const start = async () => {
    server = await createServer({
      configFile: false,
      logLevel: 'silent',
      optimizeDeps: { noDiscovery: true },
      plugins: [devtools({ eventBusConfig: { enabled: false } })],
      server: { middlewareMode: true, ws: false, watch: null },
    })
    return server
  }

  const mountClient = () => {
    globalThis.__TANSTACK_EVENT_TARGET__?.dispatchEvent(
      new CustomEvent('tanstack-devtools-core:mounted', { detail: {} }),
    )
  }

  beforeEach(() => {
    globalThis.__TANSTACK_EVENT_TARGET__ = new EventTarget()
    vi.mocked(readPackageJson).mockResolvedValue(before)
    vi.mocked(emitOutdatedDeps).mockResolvedValue(null)
    vi.spyOn(devtoolsEventClient, 'emit')
  })

  afterEach(async () => {
    await server?.close()
    server = undefined
    globalThis.__TANSTACK_EVENT_TARGET__ = null
    vi.mocked(emitOutdatedDeps).mockReset()
    vi.mocked(readPackageJson).mockReset()
    vi.restoreAllMocks()
  })

  it('should send the current package.json when it changed after the server started', async () => {
    await start()
    vi.mocked(readPackageJson).mockResolvedValue(after)

    mountClient()

    await vi.waitFor(() =>
      expect(devtoolsEventClient.emit).toHaveBeenCalledWith(
        'package-json-read',
        { packageJson: after },
      ),
    )
    expect(devtoolsEventClient.emit).not.toHaveBeenCalledWith(
      'package-json-read',
      { packageJson: before },
    )
  })

  it('should look up outdated dependencies once per package.json change, not per mount', async () => {
    vi.mocked(emitOutdatedDeps).mockResolvedValue(outdated('1.1.0'))
    const devServer = await start()
    vi.mocked(emitOutdatedDeps).mockResolvedValue(outdated('1.2.0'))
    devServer.watcher.emit('change', `${devServer.config.root}/package.json`)
    await vi.waitFor(() => expect(emitOutdatedDeps).toHaveBeenCalledTimes(2))

    mountClient()
    mountClient()

    await vi.waitFor(() =>
      expect(
        vi
          .mocked(devtoolsEventClient.emit)
          .mock.calls.filter(([event]) => event === 'outdated-deps-read'),
      ).toStrictEqual([
        ['outdated-deps-read', { outdatedDeps: outdated('1.2.0') }],
        ['outdated-deps-read', { outdatedDeps: outdated('1.2.0') }],
      ]),
    )
    expect(emitOutdatedDeps).toHaveBeenCalledTimes(2)
  })

  it('should send package.json without waiting for the outdated dependencies', async () => {
    vi.mocked(emitOutdatedDeps).mockReturnValue(new Promise(() => {}))
    await start()

    mountClient()

    await vi.waitFor(() =>
      expect(devtoolsEventClient.emit).toHaveBeenCalledWith(
        'package-json-read',
        { packageJson: before },
      ),
    )
  })
})
