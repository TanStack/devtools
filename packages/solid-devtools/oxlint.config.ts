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
