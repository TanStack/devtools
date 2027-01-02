import preact from '@preact/preset-vite'
import { devtools } from '@tanstack/devtools-vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [devtools(), preact()],
})
