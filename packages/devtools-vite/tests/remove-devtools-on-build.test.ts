// @vitest-environment node

import { createBuilder, createServer } from 'vite'
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from 'vitest'
import { devtools } from '../src/plugin'
import type { InlineConfig } from 'vite'

describe('remove-devtools-on-build', () => {
  beforeEach(() => {
    // Vitest sets it to `test`. Vite only sets its own value if there is none.
    vi.stubEnv('NODE_ENV', undefined)
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  const createConfig = (mode: string): InlineConfig => ({
    mode,
    configFile: false,
    logLevel: 'silent',
    plugins: [
      devtools({
        eventBusConfig: { enabled: false },
        consolePiping: { enabled: false },
      }),
    ],
  })

  // Resolves the config like `vite build`, but builds nothing.
  async function isActiveInBuild(mode: string) {
    const { config } = await createBuilder(createConfig(mode))
    return config.plugins.some(
      ({ name }) => name === '@tanstack/devtools:remove-devtools-on-build',
    )
  }

  async function startDevServer(mode: string) {
    const server = await createServer({
      ...createConfig(mode),
      optimizeDeps: { noDiscovery: true },
      server: { middlewareMode: true, ws: false, watch: null },
    })
    onTestFinished(() => server.close())
  }

  it.each(['development', 'staging', 'production'])(
    'should be active in `vite build --mode %s`',
    async (mode) => {
      await expect(isActiveInBuild(mode)).resolves.toBe(true)
    },
  )

  // Such a build, for example a service worker, has to match the server's pages.
  it.each(['development', 'staging'])(
    'should not be active in a build that `vite dev --mode %s` starts',
    async (mode) => {
      await startDevServer(mode)
      await expect(isActiveInBuild(mode)).resolves.toBe(false)
    },
  )

  it('should be active in a build that `vite dev --mode production` starts', async () => {
    await startDevServer('production')
    await expect(isActiveInBuild('production')).resolves.toBe(true)
  })
})
