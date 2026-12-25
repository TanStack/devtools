import pluginSolid from 'eslint-plugin-solid/configs/v2'
import { defineConfig } from 'oxlint'
import rootConfig, { jsdocConfig } from '../../oxlint.config.ts'

export default defineConfig({
  extends: [rootConfig, jsdocConfig],
  env: rootConfig.env,
  // `solid.version: 2` switches the version-aware rules to Solid 2 semantics
  settings: { ...rootConfig.settings, ...pluginSolid.settings },
  jsPlugins: ['eslint-plugin-solid'],
  rules: {
    ...pluginSolid.rules,
  },
  overrides: [
    {
      files: ['tests/**'],
      rules: {
        'solid/reactivity': 'off', // Tests read signals once on purpose to assert their current value
      },
    },
  ],
})
