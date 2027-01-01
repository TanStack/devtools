import { defineConfig } from 'oxlint'
import rootConfig, { reactConfig } from '../../oxlint.config.ts'

export default defineConfig({
  extends: [rootConfig, reactConfig],
  env: rootConfig.env,
  settings: rootConfig.settings,
})
