import { defineConfig } from 'oxlint'
import rootConfig from '../../oxlint.config.ts'

export default defineConfig({
  extends: [rootConfig],
  env: rootConfig.env,
  settings: rootConfig.settings,
})
