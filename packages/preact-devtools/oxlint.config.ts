import { defineConfig } from 'oxlint'
import rootConfig, { jsdocConfig } from '../../oxlint.config.ts'

/**
 * Native Oxlint equivalent of 'eslint-config-preact'.
 *
 * Not ported because Oxlint does not implement them: `no-dupe-args`,
 * `no-undef-init`, `strict`, `react/jsx-no-bind`, `react/jsx-uses-react`,
 * `react/jsx-uses-vars`, `react/no-deprecated` and
 * `react/prefer-stateless-function`.
 *
 * `no-empty-pattern`, `no-useless-escape` and `no-var` are left to the root
 * config, which is stricter.
 */
export default defineConfig({
  extends: [rootConfig, jsdocConfig],
  env: rootConfig.env,
  settings: rootConfig.settings,
  plugins: ['react'],
  rules: {
    // 'eslint:recommended'
    'constructor-super': 'error',
    'getter-return': 'error',
    'no-case-declarations': 'error',
    'no-const-assign': 'error',
    'no-dupe-class-members': 'error',
    'no-dupe-keys': 'error',
    'no-func-assign': 'error',
    'no-new-native-nonconstructor': 'error',
    'no-obj-calls': 'error',
    'no-prototype-builtins': 'error',
    'no-setter-return': 'error',
    'no-this-before-super': 'error',
    'no-undef': 'error',
    'no-unexpected-multiline': 'error',
    'no-unreachable': 'error',
    'no-unsafe-negation': 'error',

    // Preact / JSX
    'react/display-name': ['warn', { ignoreTranspilerName: false }],
    'react/jsx-key': ['error', { checkFragmentShorthand: true }],
    'react/jsx-no-comment-textnodes': 'error',
    'react/jsx-no-duplicate-props': 'error',
    'react/jsx-no-target-blank': 'error',
    'react/jsx-no-undef': 'error',
    'react/no-danger': 'warn',
    'react/no-did-mount-set-state': 'error',
    'react/no-did-update-set-state': 'error',
    'react/no-find-dom-node': 'error',
    'react/no-is-mounted': 'error',
    'react/no-string-refs': 'error',
    'react/prefer-es6-class': 'error',
    'react/require-render-return': 'error',
    'react/self-closing-comp': 'error',

    // Hooks
    'react/exhaustive-deps': 'error',
    'react/rules-of-hooks': 'error',

    // General JavaScript error avoidance
    'no-caller': 'error',
    'no-else-return': 'warn',
    'no-iterator': 'error',
    'no-lonely-if': 'error',
    'no-multi-str': 'warn',
    'no-new-wrappers': 'error',
    'no-proto': 'error',
    'no-unneeded-ternary': 'error',
    'no-useless-call': 'warn',
    'no-useless-computed-key': 'warn',
    'no-useless-concat': 'warn',
    'no-useless-constructor': 'warn',
    'no-useless-rename': 'warn',

    // General JavaScript style
    'object-shorthand': 'warn',
    'prefer-arrow-callback': 'warn',
    'prefer-rest-params': 'warn',
    'prefer-spread': 'warn',
    'prefer-template': 'warn',
    radix: 'warn',
    'unicode-bom': 'error',
  },
})
