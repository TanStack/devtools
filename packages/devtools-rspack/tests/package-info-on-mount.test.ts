// @vitest-environment node

import {
  emitOutdatedDeps,
  readPackageJson,
} from '@tanstack/devtools-bundler-core'
import { devtoolsEventClient } from '@tanstack/devtools-client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TanStackDevtoolsRspackPlugin } from '../src/plugin'
import type { OutdatedDeps } from '@tanstack/devtools-client'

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
  /** Applies the plugin and returns a function that runs a watch build. */
  const start = async () => {
    let watchRun = () => Promise.resolve()
    let done = () => {}
    const compiler = {
      options: { mode: 'development' },
      webpack: {
        EntryPlugin: class {
          apply() {}
        },
      },
      modifiedFiles: undefined as Set<string> | undefined,
      hooks: {
        beforeCompile: { tap: () => {}, tapPromise: () => {} },
        watchRun: {
          tapPromise: (_name: string, fn: typeof watchRun) => (watchRun = fn),
        },
        done: { tap: (_name: string, fn: typeof done) => (done = fn) },
      },
    }
    new TanStackDevtoolsRspackPlugin().apply(compiler)

    const build = async (...modifiedFiles: Array<string>) => {
      compiler.modifiedFiles = modifiedFiles.length
        ? new Set(modifiedFiles)
        : undefined
      await watchRun()
      done()
    }
    await build()
    return build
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

  afterEach(() => {
    globalThis.__TANSTACK_EVENT_TARGET__ = null
    vi.mocked(emitOutdatedDeps).mockReset()
    vi.mocked(readPackageJson).mockReset()
    vi.restoreAllMocks()
  })

  it('should send the current package.json when it changed without a rebuild', async () => {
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

  it('should look up outdated dependencies once per package.json change, not per mount or rebuild', async () => {
    vi.mocked(emitOutdatedDeps).mockResolvedValue(outdated('1.1.0'))
    const build = await start()
    await build('/app/src/main.tsx')
    expect(emitOutdatedDeps).toHaveBeenCalledTimes(1)
    vi.mocked(emitOutdatedDeps).mockResolvedValue(outdated('1.2.0'))
    await build('/app/package.json')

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
