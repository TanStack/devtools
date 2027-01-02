import { mergeConfig } from 'vitest/config'
import svelteConfig from './vite.config.svelte'

/**
 * Compiles the Svelte components a second time, for server rendering. 'package.json' exports the
 * result under the conditions that make 'svelte' itself resolve to its server build.
 */
export default mergeConfig(svelteConfig, {
  build: {
    ssr: true,
    // 'ssr' ignores the 'esm' directory in the file names of 'lib'.
    outDir: './dist/svelte-server/esm',
  },
})
