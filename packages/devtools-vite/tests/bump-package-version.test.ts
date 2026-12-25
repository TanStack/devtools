// @vitest-environment node

import { installPackage } from '@tanstack/devtools-bundler-core'
import { devtoolsEventClient } from '@tanstack/devtools-client'
import { createServer } from 'vite'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { devtools } from '../src/plugin'
import type { ViteDevServer } from 'vite'

// The event client does nothing outside development, and checks that on import.
vi.hoisted(() => {
  vi.stubEnv('NODE_ENV', 'development')
  // The plugin does not listen in CI.
  vi.stubEnv('CI', '')
})

vi.mock(import('@tanstack/devtools-bundler-core'), async (importOriginal) => ({
  ...(await importOriginal()),
  emitOutdatedDeps: () => Promise.resolve(null),
  installPackage: vi.fn<typeof installPackage>(),
}))

describe('bump-package-version', () => {
  let server: ViteDevServer | undefined

  beforeEach(() => {
    globalThis.__TANSTACK_EVENT_TARGET__ = new EventTarget()
    vi.mocked(installPackage).mockResolvedValue({ success: true })
    vi.spyOn(devtoolsEventClient, 'emit')
  })

  afterEach(async () => {
    await server?.close()
    server = undefined
    globalThis.__TANSTACK_EVENT_TARGET__ = null
    vi.restoreAllMocks()
  })

  it('should report success when the plugin has no import to add', async () => {
    server = await createServer({
      configFile: false,
      logLevel: 'silent',
      optimizeDeps: { noDiscovery: true },
      plugins: [
        devtools({ eventBusConfig: { enabled: false } }),
        {
          name: 'devtools-file',
          resolveId: (id) =>
            id.endsWith('devtools-file.tsx') ? id : undefined,
          load: (id) =>
            id.endsWith('devtools-file.tsx')
              ? `import { TanStackDevtools } from '@tanstack/react-devtools'; export { TanStackDevtools }`
              : undefined,
        },
      ],
      server: { middlewareMode: true, ws: false, watch: null },
    })
    // The plugin only tries to add a plugin once it has seen the devtools file.
    await server.transformRequest('/devtools-file.tsx').catch(() => null)

    globalThis.__TANSTACK_EVENT_TARGET__?.dispatchEvent(
      new CustomEvent('tanstack-devtools-core:bump-package-version', {
        detail: {
          payload: {
            packageName: '@tanstack/react-router',
            devtoolsPackage: '@tanstack/react-router-devtools',
            pluginName: 'TanStack Router Devtools',
            minVersion: '1.0.0',
          },
        },
      }),
    )

    await vi.waitFor(() =>
      expect(devtoolsEventClient.emit).toHaveBeenCalledWith(
        'devtools-installed',
        { packageName: '@tanstack/react-router-devtools', success: true },
      ),
    )
    expect(installPackage).toHaveBeenCalledWith('@tanstack/react-router@^1.0.0')
    expect(devtoolsEventClient.emit).not.toHaveBeenCalledWith(
      'plugin-added',
      expect.anything(),
    )
  })
})
