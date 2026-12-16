import { fileURLToPath } from 'node:url'
import solid from '@solidjs/vite-plugin'
import { tanstackViteConfig } from '@tanstack/vite-config'
import { defineConfig, mergeConfig } from 'vitest/config'
import packageJson from './package.json'
import type { Plugin } from 'vite'

const config = defineConfig({
  plugins: [
    solid({
      ssr: process.env.VITEST !== 'true',
    }) as any satisfies Plugin,
  ],
  test: {
    name: packageJson.name,
    dir: './',
    watch: false,
    environment: 'jsdom',
    typecheck: { enabled: true },
    setupFiles: ['./tests/test-setup.ts'],
    globals: true,
    // Solid component mounts in tests/theme.test.ts share the same CI-load
    // profile as @tanstack/devtools-ui. Raise the default 5s timeout so a
    // loaded GitHub runner does not flake test:lib.
    testTimeout: 30_000,
    hookTimeout: 30_000,
    alias: {
      '@tanstack/devtools-utils/angular': fileURLToPath(
        new URL('../devtools-utils/src/angular/index.ts', import.meta.url),
      ),
      '@tanstack/devtools-utils/react': fileURLToPath(
        new URL('../devtools-utils/src/react/index.ts', import.meta.url),
      ),
      '@tanstack/devtools-utils/solid': fileURLToPath(
        new URL('../devtools-utils/src/solid/index.ts', import.meta.url),
      ),
    },
  },
})

export default mergeConfig(
  config,
  tanstackViteConfig({
    entry: [
      './src/core/index.ts',
      './src/core/production.ts',
      './src/react/index.ts',
      './src/react/production.ts',
      './src/solid/index.ts',
      './src/solid/production.ts',
      './src/angular/index.ts',
      './src/angular/production.ts',
    ],
    srcDir: './src',
    tsconfigPath: './tsconfig.json',
    outDir: './dist',
    cjs: false,
  }),
)
