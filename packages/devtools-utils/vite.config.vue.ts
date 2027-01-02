import { tanstackViteConfig } from '@tanstack/vite-config'
import { defineConfig, mergeConfig } from 'vitest/config'
import packageJson from './package.json'

const config = defineConfig({
  plugins: [],
  test: {
    name: packageJson.name,
    dir: './',
    watch: false,
    environment: 'jsdom',
    setupFiles: ['./tests/test-setup.ts'],
    globals: true,
  },
})

export default mergeConfig(
  config,
  tanstackViteConfig({
    entry: ['./src/vue/index.ts'],
    srcDir: './src/vue',
    // 'tsup.config.ts' creates the declarations.
    exclude: ['./src/vue'],
    outDir: './dist/vue',
    cjs: false,
  }),
)
