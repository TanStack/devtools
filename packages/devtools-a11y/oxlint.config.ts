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
      files: ['src/react/**'],
      plugins: reactConfig.plugins,
      jsPlugins: reactConfig.jsPlugins,
      rules: reactConfig.rules,
    },
    {
      files: ['src/react/**/*.{jsx,tsx}'],
      plugins: reactJsxConfig.plugins,
      rules: reactJsxConfig.rules,
    },
    {
      files: ['src/preact/**'],
      // The Preact rules turn on 'no-undef', and the bundler of the app replaces `process.env.NODE_ENV`
      globals: { process: 'readonly' },
      plugins: preactConfig.plugins,
      rules: preactConfig.rules,
    },
    {
      files: ['src/vue/**'],
      plugins: vueConfig.plugins,
      rules: vueConfig.rules,
    },
    {
      // The panel in `core` is written in Solid, so its tests are too
      files: ['src/core/**', 'src/solid/**', 'tests/**'],
      // These cover the entries of every framework
      excludeFiles: [
        'tests/entries.test-d.ts',
        'tests/index.test.ts',
        'tests/production.test.ts',
      ],
      jsPlugins: solidConfig.jsPlugins,
      rules: solidConfig.rules,
    },
  ],
})
