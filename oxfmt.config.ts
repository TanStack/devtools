import { defineConfig } from 'oxfmt'

export default defineConfig({
  semi: false,
  singleQuote: true,
  trailingComma: 'all',
  printWidth: 80,
  sortPackageJson: false,
  svelte: {},
  ignorePatterns: [
    '**/.nx/',
    '**/.nx/cache',
    '**/.svelte-kit',
    '**/build',
    '**/coverage',
    '**/dist',
    '**/docs',
    '**/old-examples',
    'pnpm-lock.yaml',
  ],
})
