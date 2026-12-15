import { tanstackConfig } from '@tanstack/oxfmt-config'
import { defineConfig } from 'oxfmt'

export default defineConfig({
  ...tanstackConfig,
  svelte: {},
  ignorePatterns: [
    ...tanstackConfig.ignorePatterns,
    '**/.nx/',
    '**/docs',
    '**/old-examples',
  ],
})
