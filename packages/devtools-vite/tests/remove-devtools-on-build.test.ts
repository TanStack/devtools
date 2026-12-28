// @vitest-environment node

import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build, createServer } from 'vite'
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import { devtools } from '../src/plugin'
import type { InlineConfig, Rollup } from 'vite'

describe('remove devtools on build', () => {
  let root: string

  beforeAll(() => {
    root = mkdtempSync(join(tmpdir(), 'tsd-remove-on-build-'))
    writeFileSync(
      join(root, 'App.tsx'),
      `import { TanStackDevtools } from '@tanstack/react-devtools'\nexport const App = () => <TanStackDevtools />\n`,
    )
  })

  beforeEach(() => {
    // Vitest sets it to `test`. Vite only sets its own value if there is none.
    vi.stubEnv('NODE_ENV', undefined)
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  afterAll(() => {
    rmSync(root, { recursive: true, force: true })
  })

  const createConfig = (mode?: string): InlineConfig => ({
    root,
    mode,
    configFile: false,
    logLevel: 'silent',
    // The classic runtime needs no react import.
    oxc: { jsx: { runtime: 'classic' } },
    plugins: [
      devtools({
        logging: false,
        eventBusConfig: { enabled: false },
        consolePiping: { enabled: false },
      }),
    ],
  })

  async function buildApp(mode?: string) {
    const [result] = (await build({
      ...createConfig(mode),
      build: {
        write: false,
        lib: { entry: join(root, 'App.tsx'), formats: ['es'] },
        rollupOptions: { external: ['@tanstack/react-devtools'] },
      },
    })) as Array<Rollup.RollupOutput>
    return result!.output[0].code
  }

  // A dev server keeps the devtools in the pages it serves in these modes.
  it.each(['development', 'staging'])(
    'should keep the devtools in a build that a dev server in mode %s starts',
    async (mode) => {
      const server = await createServer({
        ...createConfig(mode),
        server: { middlewareMode: true, ws: false },
      })
      try {
        await expect(buildApp(server.config.mode)).resolves.toContain(
          'TanStackDevtools',
        )
      } finally {
        await server.close()
      }
    },
  )

  it.each([
    { command: 'vite build' },
    { command: 'vite build --mode development', mode: 'development' },
    { command: 'NODE_ENV=development vite build', nodeEnv: 'development' },
  ])('should remove the devtools with $command', async ({ mode, nodeEnv }) => {
    vi.stubEnv('NODE_ENV', nodeEnv)
    await expect(buildApp(mode)).resolves.not.toContain('TanStackDevtools')
  })
})
