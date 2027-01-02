import solid from '@solidjs/vite-plugin'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { tanstackViteConfig } from '@tanstack/vite-config'
import { defineConfig, mergeConfig } from 'vitest/config'
import packageJson from './package.json'

const config = defineConfig({
  plugins:
    process.env.VITEST === 'true'
      ? [
          svelte(),
          solid({
            include: /\/devtools-utils\/(?:src|tests)\/solid\/.*\.tsx$/,
          }) as any,
        ]
      : [],
  resolve:
    process.env.VITEST === 'true' ? { conditions: ['browser'] } : undefined,
  test: {
    name: packageJson.name,
    dir: './',
    watch: false,
    environment: 'jsdom',
    setupFiles: ['./tests/test-setup.ts'],
    globals: true,
    typecheck: { enabled: true },
    // Load Solid's browser build for '@solidjs/web' as well, so it shares one
    // copy of 'solid-js' with the tests.
    server: { deps: { inline: [/solid-js/, /@solidjs\/web/] } },
  },
})

export default mergeConfig(
  config,
  tanstackViteConfig({
    entry: ['./src/react/index.ts'],
    srcDir: './src/react',
    // 'tsup.config.ts' creates the declarations.
    exclude: ['./src/react'],
    outDir: './dist/react',
    cjs: false,
  }),
)
