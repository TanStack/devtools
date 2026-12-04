import { defineConfig } from 'oxlint'
import rootConfig from '../../oxlint.config.ts'

export default defineConfig({
  extends: [rootConfig],
  env: rootConfig.env,
  settings: rootConfig.settings,
  plugins: ['react'],
  rules: {
    // 'eslint-plugin-react-hooks'
    'react/exhaustive-deps': 'error',
    'react/rules-of-hooks': 'error',
  },
})
