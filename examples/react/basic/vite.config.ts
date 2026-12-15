import { devtools } from '@tanstack/devtools-vite'
import react from '@vitejs/plugin-react'
import sonda from 'sonda/vite'
import { defineConfig } from 'vite'
import Inspect from 'vite-plugin-inspect'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    devtools({
      removeDevtoolsOnBuild: true,
    }),

    Inspect(),
    sonda() as any,
    react({
      // babel: {
      //   plugins: [['babel-plugin-react-compiler', { target: '19' }]],
      // },
    }),
  ],
  build: {
    sourcemap: true,
  },
})
