import { defineConfig } from 'oxlint'
import rootConfig, { preactConfig } from '../../oxlint.config.ts'

export default defineConfig({
  extends: [rootConfig, preactConfig],
  env: rootConfig.env,
  settings: rootConfig.settings,
})
