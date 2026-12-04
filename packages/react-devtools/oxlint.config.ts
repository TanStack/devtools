import { createRequire } from 'node:module'
import pluginReact from '@eslint-react/eslint-plugin'
import { defineConfig } from 'oxlint'
import rootConfig from '../../oxlint.config.ts'

/**
 * '@eslint-react/eslint-plugin' v1 bundles one plugin per rule prefix, so each
 * one is loaded as its own JS plugin, resolved from the bundling package.
 */
const requireFromEslintReact = createRequire(
  createRequire(import.meta.url).resolve('@eslint-react/eslint-plugin'),
)
const eslintReactPlugins = [
  { name: '@eslint-react', specifier: 'eslint-plugin-react-x' },
  { name: '@eslint-react/dom', specifier: 'eslint-plugin-react-dom' },
  { name: '@eslint-react/web-api', specifier: 'eslint-plugin-react-web-api' },
  {
    name: '@eslint-react/hooks-extra',
    specifier: 'eslint-plugin-react-hooks-extra',
  },
  {
    name: '@eslint-react/naming-convention',
    specifier: 'eslint-plugin-react-naming-convention',
  },
].map(({ name, specifier }) => ({
  name,
  specifier: requireFromEslintReact.resolve(specifier),
}))

export default defineConfig({
  extends: [rootConfig],
  env: rootConfig.env,
  settings: rootConfig.settings,
  plugins: ['react'],
  jsPlugins: eslintReactPlugins,
  rules: {
    // 'eslint-plugin-react-hooks'
    'react/exhaustive-deps': 'error',
    'react/rules-of-hooks': 'error',
    // 'eslint-plugin-react-compiler'
    'react/error-boundaries': 'error',
    'react/globals': 'error',
    'react/immutability': 'error',
    'react/incompatible-library': 'error',
    'react/preserve-manual-memoization': 'error',
    'react/purity': 'error',
    'react/refs': 'error',
    'react/set-state-in-effect': 'error',
    'react/set-state-in-render': 'error',
    'react/static-components': 'error',
    'react/unsupported-syntax': 'error',
    'react/use-memo': 'error',
    // '@eslint-react/eslint-plugin'
    ...pluginReact.configs.recommended.rules,
    '@eslint-react/dom/no-missing-button-type': 'off',
  },
})
