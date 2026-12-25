import { defineConfig } from 'oxlint'
import rootConfig, { jsdocConfig } from '../../oxlint.config.ts'

export default defineConfig({
  extends: [rootConfig, jsdocConfig],
  env: rootConfig.env,
  settings: rootConfig.settings,
})
