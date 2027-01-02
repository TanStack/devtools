import { tanstackViteConfig } from '@tanstack/vite-config'
import { defineConfig, mergeConfig } from 'vitest/config'
import packageJson from './package.json'

const config = defineConfig({
  plugins: [],
  test: {
    name: packageJson.name,
    dir: './',
    watch: false,
    environment: 'happy-dom',
    typecheck: { enabled: true },
    globals: true,
  },
})

export default mergeConfig(
  config,
  tanstackViteConfig({
    cjs: false,
    entry: ['./src/index.ts', './src/loader.ts', './src/console-pipe-entry.ts'],
    srcDir: './src',
  }),
)
