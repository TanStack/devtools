import { defineConfig } from 'oxlint'
import rootConfig, { solidConfig } from '../../oxlint.config.ts'

export default defineConfig({
  extends: [rootConfig, solidConfig],
  env: rootConfig.env,
  settings: { ...rootConfig.settings, ...solidConfig.settings },
  rules: {
    // `watch` wraps `createEffect` for both Solid versions
    'solid/reactivity': ['warn', { customReactiveFunctions: ['watch'] }],
  },
  overrides: [
    {
      files: ['tests/**'],
      rules: {
        'solid/reactivity': 'off', // Tests keep memos in outer variables and pass accessors to plain helpers on purpose
      },
    },
  ],
})
