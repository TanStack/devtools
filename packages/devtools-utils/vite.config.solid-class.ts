import solid from '@solidjs/vite-plugin'
import { tanstackViteConfig } from '@tanstack/vite-config'
import { defineConfig, mergeConfig } from 'vitest/config'
import packageJson from './package.json'

const config = defineConfig({
  plugins: [solid()],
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
    entry: ['./src/solid/class.ts', './src/solid/class-mount-impl.tsx'],
    srcDir: './src/solid',
    // 'tsup.config.ts' creates the declarations.
    exclude: ['./src/solid'],
    outDir: './dist/solid-class',
    cjs: false,
  }),
)
