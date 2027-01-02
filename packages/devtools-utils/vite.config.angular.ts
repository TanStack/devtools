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
    entry: ['./src/angular/index.ts'],
    srcDir: './src/angular',
    // 'tsup.config.ts' creates the declarations.
    exclude: ['./src/angular'],
    outDir: './dist/angular',
    cjs: false,
  }),
)
