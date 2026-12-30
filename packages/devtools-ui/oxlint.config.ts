import { defineConfig } from 'oxlint'
import rootConfig, { solidConfig } from '../../oxlint.config.ts'

export default defineConfig({
  extends: [rootConfig, solidConfig],
  env: rootConfig.env,
  settings: { ...rootConfig.settings, ...solidConfig.settings },
  overrides: [
    {
      files: ['tests/**'],
      rules: {
        'solid/reactivity': 'off', // Tests read signals once on purpose to assert their current value
      },
    },
  ],
})
