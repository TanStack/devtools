import { defineConfig } from 'oxlint'
import rootConfig, { vueConfig } from '../../oxlint.config.ts'

export default defineConfig({
  extends: [rootConfig, vueConfig],
  env: rootConfig.env,
  settings: rootConfig.settings,
})
