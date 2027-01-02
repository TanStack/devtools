// @vitest-environment node

import { getEventListeners } from 'node:events'
import { rspack } from '@rspack/core'
import { installPackage } from '@tanstack/devtools-bundler-core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TanStackDevtoolsRspackPlugin } from '../src/plugin'
import type { Compiler } from '@rspack/core'

// The event client does nothing outside development, and checks that on import.
vi.hoisted(() => {
  vi.stubEnv('NODE_ENV', 'development')
  // The plugin does not listen in CI.
  vi.stubEnv('CI', '')
})

// Both run the package manager.
vi.mock(import('@tanstack/devtools-bundler-core'), async (importOriginal) => ({
  ...(await importOriginal()),
  emitOutdatedDeps: () => Promise.resolve(null),
  installPackage: vi.fn<typeof installPackage>(() =>
    Promise.resolve({ success: false }),
  ),
}))

const EVENTS = [
  'install-devtools',
  'add-plugin-to-devtools',
  'bump-package-version',
  'mounted',
].map((suffix) => `tanstack-devtools-core:${suffix}`)

const countListeners = () =>
  EVENTS.map(
    (event) =>
      getEventListeners(globalThis.__TANSTACK_EVENT_TARGET__!, event).length,
  )

const requestInstall = () => {
  globalThis.__TANSTACK_EVENT_TARGET__?.dispatchEvent(
    new CustomEvent('tanstack-devtools-core:install-devtools', {
      detail: { payload: { packageName: 'some-package' } },
    }),
  )
}

describe('package management listeners', () => {
  const compilers: Array<Compiler> = []

  const createCompiler = () => {
    const compiler = rspack({
      mode: 'development',
      entry: 'data:text/javascript,',
      plugins: [new TanStackDevtoolsRspackPlugin()],
    })
    // Nothing has to be written to disk.
    compiler.hooks.shouldEmit.tap('test', () => false)
    compilers.push(compiler)
    return compiler
  }

  // A dev server watches its compiler, and only closes the watching when it stops.
  const watch = (compiler: Compiler) =>
    new Promise<() => Promise<void>>((resolve, reject) => {
      const watching = compiler.watch({}, (error, stats) => {
        if (error || stats!.hasErrors()) {
          reject(error ?? new Error(stats!.toString()))
          return
        }
        resolve(() => new Promise((done) => watching.close(() => done())))
      })
    })

  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    globalThis.__TANSTACK_EVENT_TARGET__ = new EventTarget()
  })

  afterEach(async () => {
    await Promise.all(
      compilers
        .splice(0)
        .map(
          (compiler) =>
            new Promise<void>((done) => compiler.close(() => done())),
        ),
    )
    globalThis.__TANSTACK_EVENT_TARGET__ = null
    vi.mocked(installPackage).mockClear()
    vi.restoreAllMocks()
  })

  it('should keep one listener per event when the dev server is created again', async () => {
    for (let i = 0; i < 3; i++) {
      const stop = await watch(createCompiler())
      expect(countListeners()).toStrictEqual([1, 1, 1, 1])
      await stop()
      expect(countListeners()).toStrictEqual([0, 0, 0, 0])
    }

    await watch(createCompiler())
    requestInstall()

    expect(installPackage).toHaveBeenCalledTimes(1)
  })

  it('should listen again when the same compiler is watched again', async () => {
    const compiler = createCompiler()
    const stop = await watch(compiler)
    await stop()

    await watch(compiler)

    expect(countListeners()).toStrictEqual([1, 1, 1, 1])
    requestInstall()
    expect(installPackage).toHaveBeenCalledTimes(1)
  })

  it('should keep one listener per event when the compiler rebuilds', async () => {
    const compiler = createCompiler()
    await watch(compiler)

    await new Promise<void>((done) =>
      compiler.watching!.invalidate(() => done()),
    )

    expect(countListeners()).toStrictEqual([1, 1, 1, 1])
  })
})
