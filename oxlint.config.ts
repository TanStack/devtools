import { tanstackConfig } from '@tanstack/oxlint-config'
import pluginVitest from '@vitest/eslint-plugin'
import pluginJestDom from 'eslint-plugin-jest-dom'
import pluginTestingLibrary from 'eslint-plugin-testing-library'
import { defineConfig } from 'oxlint'

export default defineConfig({
  extends: [tanstackConfig],
  plugins: ['oxc', 'vitest'],
  jsPlugins: [
    { name: 'cspell', specifier: '@cspell/eslint-plugin' },
    { name: 'unused-imports', specifier: 'eslint-plugin-unused-imports' },
  ],
  env: tanstackConfig.env,
  settings: {
    vitest: { typecheck: true },
  },
  ignorePatterns: [
    'examples/**',
    'e2e/**',
    ...(tanstackConfig.ignorePatterns ?? []),
  ],
  rules: {
    'no-case-declarations': 'off',
    'no-shadow': 'off',
    // Any `export *` counts as at least one module, so `0` disallows all of them
    'oxc/no-barrel-file': ['error', { threshold: 0 }],
    'unused-imports/no-unused-imports': 'warn',
    // Spelling
    'cspell/spellchecker': [
      'warn',
      {
        cspell: {
          words: [
            'Consolas', // Font name
            'DDMMMYY', // Default date format of the tree view
            'Laravel', // Tag in the plugin marketplace
            'Menlo', // Font name
            'Qwik', // Framework name
            'TSDT', // Name of the picture-in-picture window
            'Vinxi', // Server toolkit name
            'deadzone',
            'dequeuniversity', // Domain of the axe rule docs
            'describedby', // ARIA attribute
            'destructures',
            'extralight', // Font weight token
            'menuitemcheckbox', // ARIA role
            'menuitemradio', // ARIA role
            'napi', // Node-API
            'neodrag', // Library name
            'pathed',
            'popout', // Part of our public interface (`onPopout`)
            'redispatches',
            'resizer',
            'scrollers',
            'serp', // Search engine results page
            'solidjs', // Our target framework
            'spinbutton', // ARIA role
            'subcomponent',
            'teardowns',
            'tsqd', // Class name prefix from TanStack Query Devtools
            'tsrd', // CSS variable prefix from TanStack Router Devtools
            'undocked',
            'unkeyed',
            'unsalvageable',
            'webmcp', // Our package name
            'wordmark',
            'workerd', // Cloudflare Workers runtime
          ],
        },
      },
    ],
  },
  overrides: [
    {
      files: ['**/*.spec.ts*', '**/*.test.ts*', '**/*.test-d.ts*'],
      jsPlugins: [
        { name: 'vitest-js', specifier: '@vitest/eslint-plugin' },
        { name: 'jest-dom', specifier: 'eslint-plugin-jest-dom' },
        { name: 'testing-library', specifier: 'eslint-plugin-testing-library' },
      ],
      rules: {
        ...pluginVitest.configs.recommended.rules,
        ...pluginJestDom.configs['flat/recommended'].rules,
        // `toHaveTextContent` matches substrings, so exact `textContent` checks stay as `toBe`
        'jest-dom/prefer-to-have-text-content': 'off',
        ...pluginTestingLibrary.configs['flat/dom'].rules,
        'testing-library/no-debugging-utils': 'error',
        'testing-library/no-dom-import': 'error',
        'testing-library/no-manual-cleanup': 'error',
        'testing-library/no-render-in-lifecycle': 'error',
        // Tests destructure queries from the render result instead of using `screen`
        'testing-library/prefer-screen-queries': 'off',
        // Helpers named `expect*` (e.g. `expectRegistered`) wrap `expect` calls
        'vitest/expect-expect': [
          'error',
          { assertFunctionNames: ['expect', 'expect*'] },
        ],
        'vitest/consistent-each-for': [
          'error',
          { describe: 'each', it: 'each' },
        ],
        'vitest/consistent-test-filename': 'error',
        'vitest/consistent-test-it': [
          'error',
          { fn: 'it', withinDescribe: 'it' },
        ],
        'vitest/consistent-vitest-vi': 'error',
        'vitest/hoisted-apis-on-top': 'error',
        'vitest/max-nested-describe': 'error',
        'vitest/no-alias-methods': 'error',
        'vitest/no-conditional-tests': 'error',
        'vitest/no-duplicate-hooks': 'error',
        'vitest/no-large-snapshots': 'error',
        'vitest/no-test-prefixes': 'error',
        'vitest/no-test-return-statement': 'error',
        'vitest/prefer-called-times': 'error',
        'vitest/prefer-called-with': 'error',
        'vitest/prefer-comparison-matcher': 'error',
        'vitest/prefer-each': 'error',
        'vitest/prefer-equality-matcher': 'error',
        'vitest/prefer-expect-resolves': 'error',
        'vitest/prefer-expect-type-of': 'error',
        'vitest/prefer-hooks-in-order': 'error',
        'vitest/prefer-hooks-on-top': 'error',
        'vitest/prefer-import-in-mock': 'error',
        'vitest/prefer-importing-vitest-globals': 'error',
        'vitest/prefer-lowercase-title': ['error', { ignore: ['describe'] }],
        'vitest/prefer-mock-promise-shorthand': 'error',
        'vitest/prefer-mock-return-shorthand': 'error',
        'vitest/prefer-snapshot-hint': 'error',
        'vitest/prefer-spy-on': 'error',
        'vitest/prefer-strict-equal': 'error',
        'vitest/prefer-strict-boolean-matchers': 'error',
        'vitest/prefer-to-be': 'error',
        'vitest/prefer-to-be-object': 'error',
        'vitest/prefer-to-contain': 'error',
        'vitest/prefer-to-have-been-called-times': 'error',
        'vitest/prefer-to-have-length': 'error',
        'vitest/prefer-todo': 'error',
        'vitest/require-awaited-expect-poll': 'error',
        'vitest/require-hook': 'error',
        'vitest/require-mock-type-parameters': 'error',
        'vitest/require-to-throw-message': 'error',
        'vitest/require-top-level-describe': 'error',
        'vitest-js/no-conditional-in-test': 'error',
        'vitest/padding-around-after-all-blocks': 'error',
        'vitest/padding-around-after-each-blocks': 'error',
        'vitest/padding-around-before-all-blocks': 'error',
        'vitest/padding-around-before-each-blocks': 'error',
        'vitest/padding-around-describe-blocks': 'error',
        'vitest/padding-around-test-blocks': 'error',
        'vitest-js/prefer-vi-mocked': 'error',
      },
    },
    {
      files: ['**/*.test-d.ts*'],
      rules: {
        // Type tests narrow results with `if` to check the type of each state
        'vitest-js/no-conditional-in-test': 'off',
        // Type tests can assert only through `@ts-expect-error`, which has no runtime `expect`
        'vitest/expect-expect': 'off',
      },
    },
  ],
})
