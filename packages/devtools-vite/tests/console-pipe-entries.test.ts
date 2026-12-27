// @vitest-environment node

import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'vite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { devtools } from '../src/plugin'
import type { ViteDevServer } from 'vite'

const FILES = {
  // Imports the entry back, like an app that exports its router from there.
  'main.ts': `import { text } from './app'\nexport const router = text`,
  'app.ts': `import { router } from './main'\nexport const text = 'app'\nexport const get = () => router`,
  'inline.html': `<script type="module">import '/app.ts'</script>`,
  'server.ts': `import './page'\nexport const value = 1`,
  'page.ts': `export const page = 1`,
  'module.mjs': `import './page'`,
  'route.ts': `/* Route */\n'use client'\nimport './page'\nexport const route = 1`,
}

describe('console pipe entries', () => {
  let root: string
  let server: ViteDevServer

  beforeAll(async () => {
    // The real path, as Vite resolves ids through symlinks such as macOS /var.
    root = realpathSync(mkdtempSync(join(tmpdir(), 'tsd-console-pipe-')))
    for (const [name, code] of Object.entries(FILES)) {
      writeFileSync(join(root, name), code)
    }
    server = await createServer({
      root,
      mode: 'development',
      configFile: false,
      logLevel: 'silent',
      server: { middlewareMode: true, ws: false },
      optimizeDeps: { noDiscovery: true },
      plugins: [
        devtools({ eventBusConfig: { enabled: false } }),
        {
          name: 'virtual-routes',
          resolveId: (id) => (id === 'virtual:routes' ? `\0${id}` : undefined),
          load: (id) =>
            id === '\0virtual:routes' ? `import '/route.ts'` : undefined,
        },
      ],
    })
  })

  afterAll(async () => {
    await server.close()
    rmSync(root, { recursive: true, force: true })
  })

  // Requests a module of the client like a browser does.
  async function request(url: string) {
    const result = await server.environments.client.transformRequest(url)
    return result!.code
  }

  // Runs the hook without its filter.
  function transform(code: string, id: string): string | undefined {
    const plugin = devtools().find(
      ({ name }) => name === '@tanstack/devtools:console-pipe-transform',
    )!
    const { handler } = plugin.transform as any
    const { client: environment } = server.environments
    return handler.call({ environment }, code, id)
  }

  it('should import the pipe first in an entry, but not in its imports', async () => {
    const main = await request('/main.ts')
    const app = await request('/app.ts')

    expect(main).toMatch(/^import "[^"]*tanstack-devtools-console-pipe"/)
    expect(app).not.toContain('console-pipe')
  })

  it('should keep the pipe when an entry changes that is imported back', async () => {
    const { moduleGraph } = server.environments.client
    await request('/main.ts')
    await request('/app.ts')
    const main = (await moduleGraph.getModuleByUrl('/main.ts'))!
    expect(main.importers.size).toBe(1)
    moduleGraph.invalidateModule(main)

    await expect(request('/main.ts')).resolves.toContain('console-pipe')
  })

  it('should import the pipe in an inline script', async () => {
    await server.transformIndexHtml('/inline.html', FILES['inline.html'])

    await expect(
      request('/inline.html?html-proxy&index=0.js'),
    ).resolves.toContain('console-pipe')
  })

  it('should import the pipe in an entry of the server', async () => {
    const { ssr } = server.environments
    const entry = await ssr.transformRequest('/server.ts')
    const page = await ssr.transformRequest('/page.ts')

    expect(entry!.code).toContain('console-pipe')
    expect(page!.code).not.toContain('console-pipe')
  })

  it('should import the pipe after the directives of a file that only a virtual module imports', async () => {
    await request('virtual:routes')
    const route = await request('/route.ts')

    expect(route).toMatch(
      /^\/\* Route \*\/\n['"]use client['"];?\nimport "[^"]*tanstack-devtools-console-pipe"/,
    )
  })

  it('should import the pipe in an .mjs entry', async () => {
    await expect(request('/module.mjs')).resolves.toContain('console-pipe')
  })

  const PIPE = `import 'virtual:tanstack-devtools-console-pipe';`

  it.each([
    [
      'a hashbang',
      `#!/usr/bin/env node\nrun()`,
      `#!/usr/bin/env node\n${PIPE}run()`,
    ],
    [
      'a directive and a comment',
      `'use client' // a\nrun()`,
      `'use client' // a\n${PIPE}run()`,
    ],
    [
      'a directive on the same line',
      `"use client"; run()`,
      `"use client"; ${PIPE}run()`,
    ],
    [
      'a comment in a directive',
      `'use client' /* a */; run()`,
      `'use client' /* a */; ${PIPE}run()`,
    ],
    ['no directive but a string', `'use a'.length`, `${PIPE}'use a'.length`],
    // Slow if the regular expression tries every way to split the comments.
    [
      'a string before many comments',
      `'use a'${'/**/'.repeat(50)}.length`,
      `${PIPE}'use a'${'/**/'.repeat(50)}.length`,
    ],
    ['only a directive', `'use client'`, undefined],
  ])('should keep the code valid with %s', (_name, code, expected) => {
    expect(transform(code, '/entry.ts')).toBe(expected)
  })

  // Vite before 6.3 ignores the filter of the hook.
  it.each(['/a.css', '/a.ts?raw', '/node_modules/a/index.js', '/dist/a.js'])(
    'should leave %s alone without the filter',
    (id) => {
      expect(transform('code', id)).toBeUndefined()
    },
  )

  it('should serve the pipe', async () => {
    await expect(
      request('virtual:tanstack-devtools-console-pipe'),
    ).resolves.toContain('__tsdConsolePipe')
  })
})
