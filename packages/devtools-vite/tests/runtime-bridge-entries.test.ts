// @vitest-environment node

import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { createServer } from 'vite'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { devtools } from '../src/plugin'
import type { RunnableDevEnvironment, ViteDevServer } from 'vite'

const BRIDGE = 'virtual:tanstack-devtools-runtime-bridge'

const FILES = {
  'package-lock.json': '{}',
  // Like TanStack AI: the app only imports `lib`, which imports the client.
  'node_modules/lib/package.json': `{ "name": "lib", "type": "module", "main": "index.js" }`,
  'node_modules/lib/index.js': `export { emit } from 'event-client'`,
  'node_modules/event-client/package.json': `{ "name": "event-client", "type": "module", "main": "index.js" }`,
  // Looks up the target when it emits, like `EventClient`.
  'node_modules/event-client/index.js': `export const emit = (detail) =>
  globalThis.__TANSTACK_EVENT_TARGET__?.dispatchEvent(
    new CustomEvent('tanstack-dispatch-event', { detail }),
  )`,
  'server.ts': `import { send } from './page'\nexport const run = send`,
  'page.ts': `import { emit } from 'lib'\nexport const send = emit`,
}

describe('runtime bridge entries', () => {
  let root: string
  let server: ViteDevServer

  beforeAll(async () => {
    // The real path, as Vite resolves ids through symlinks such as macOS /var.
    root = realpathSync(mkdtempSync(join(tmpdir(), 'tsd-runtime-bridge-')))
    for (const [name, code] of Object.entries(FILES)) {
      mkdirSync(dirname(join(root, name)), { recursive: true })
      writeFileSync(join(root, name), code)
    }
    // Without the event bus nothing sets the global target, like in a worker.
    globalThis.__TANSTACK_EVENT_TARGET__ = null
    server = await createServer({
      root,
      mode: 'development',
      configFile: false,
      logLevel: 'silent',
      server: { middlewareMode: true, ws: false },
      optimizeDeps: { noDiscovery: true },
      plugins: [
        devtools({
          eventBusConfig: { enabled: false },
          consolePiping: { enabled: false },
        }),
      ],
    })
  })

  afterAll(async () => {
    await server.close()
    rmSync(root, { recursive: true, force: true })
    globalThis.__TANSTACK_EVENT_TARGET__ = null
  })

  it('should send the events of an externalized dependency to the dev server', async () => {
    const ssr = server.environments.ssr as RunnableDevEnvironment
    const onToServer = vi.fn<(event: unknown) => void>()
    ssr.hot.on('tsd:to-server', onToServer)
    const event = { type: 'test:event', payload: {}, pluginId: 'test' }

    const { run } = await ssr.runner.import('/server.ts')
    run(event)

    await vi.waitFor(() => expect(onToServer).toHaveBeenCalledTimes(1))
    expect(onToServer.mock.calls[0]![0]).toStrictEqual(event)
  })

  it('should import the bridge first in an entry of the server, but not in its imports', async () => {
    const { ssr } = server.environments
    const entry = await ssr.transformRequest('/server.ts')
    const page = await ssr.transformRequest('/page.ts')

    expect(entry!.deps![0]).toContain(BRIDGE)
    expect(page!.code).not.toContain(BRIDGE)
  })

  it('should not import the bridge on the client', async () => {
    const { client } = server.environments
    const entry = await client.transformRequest('/server.ts')

    expect(entry!.code).not.toContain(BRIDGE)
  })
})
