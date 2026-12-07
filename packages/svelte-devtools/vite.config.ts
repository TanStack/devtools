import { svelte } from '@sveltejs/vite-plugin-svelte'
import { tanstackViteConfig } from '@tanstack/vite-config'
import { defineConfig, mergeConfig } from 'vitest/config'
import packageJson from './package.json'

const config = defineConfig({
  plugins: [svelte() as any],
  resolve:
    process.env.VITEST === 'true' ? { conditions: ['browser'] } : undefined,
  test: {
    name: packageJson.name,
    dir: './tests',
    watch: false,
    environment: 'jsdom',
    typecheck: { enabled: true },
    globals: true,
  },
})

export default mergeConfig(
  config,
  tanstackViteConfig({
    entry: ['./src/index.ts'],
    srcDir: './src',
    externalDeps: ['svelte'],
    cjs: false,
  }),
)
