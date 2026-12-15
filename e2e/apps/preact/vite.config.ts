import preact from '@preact/preset-vite'
import { devtools } from '@tanstack/devtools-vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [devtools(), preact()],
  server: {
    port: 4179,
    strictPort: true,
  },
})
