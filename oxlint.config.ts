import { tanstackConfig } from '@tanstack/oxlint-config'
import { defineConfig } from 'oxlint'

export default defineConfig({
  extends: [tanstackConfig],
  jsPlugins: [
    { name: 'unused-imports', specifier: 'eslint-plugin-unused-imports' },
  ],
  env: tanstackConfig.env,
  ignorePatterns: [
    'examples/**',
    'e2e/**',
    ...(tanstackConfig.ignorePatterns ?? []),
  ],
  rules: {
    'no-case-declarations': 'off',
    'no-shadow': 'off',
    'unused-imports/no-unused-imports': 'warn',
  },
})
