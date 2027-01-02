import { defineConfig } from 'oxlint'
import rootConfig, {
  preactConfig,
  reactConfig,
  reactJsxConfig,
  solidConfig,
  vueConfig,
} from '../../oxlint.config.ts'

export default defineConfig({
  extends: [rootConfig],
  env: rootConfig.env,
  // Oxlint has no `settings` in `overrides`; only the Solid rules read `solid.version`
  settings: { ...rootConfig.settings, ...solidConfig.settings },
  overrides: [
    {
      files: ['src/react/**', 'tests/react/**', 'tests/react.test-d.ts'],
      plugins: reactConfig.plugins,
      jsPlugins: reactConfig.jsPlugins,
      rules: reactConfig.rules,
    },
    {
      files: ['src/react/**/*.{jsx,tsx}', 'tests/react/**/*.{jsx,tsx}'],
      plugins: reactJsxConfig.plugins,
      rules: reactJsxConfig.rules,
    },
    {
      files: ['tests/react/**'],
      rules: {
        '@eslint-react/dom-no-flush-sync': 'off', // Tests render synchronously to assert right after each render
      },
    },
    {
      files: ['src/preact/**', 'tests/preact/**', 'tests/preact.test-d.ts'],
      plugins: preactConfig.plugins,
      rules: preactConfig.rules,
    },
    {
      files: ['src/vue/**', 'tests/vue/**', 'tests/vue.test-d.ts'],
      plugins: vueConfig.plugins,
      rules: vueConfig.rules,
    },
    {
      files: ['src/solid/**', 'tests/solid/**', 'tests/solid.test-d.ts'],
      jsPlugins: solidConfig.jsPlugins,
      rules: {
        ...solidConfig.rules,
        // `insert` tracks its callback, and `reactiveProps` reads its source when a prop is read
        'solid/reactivity': [
          'warn',
          { customReactiveFunctions: ['insert', 'reactiveProps'] },
        ],
      },
    },
  ],
})
