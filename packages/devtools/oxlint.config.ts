import { defineConfig } from 'oxlint'
import rootConfig, { solidConfig } from '../../oxlint.config.ts'

export default defineConfig({
  extends: [rootConfig, solidConfig],
  env: rootConfig.env,
  settings: { ...rootConfig.settings, ...solidConfig.settings },
  rules: {
    // These run their callback later, like an event handler
    'solid/reactivity': [
      'warn',
      { customReactiveFunctions: ['acceptStripDrags', 'on'] },
    ],
  },
})
