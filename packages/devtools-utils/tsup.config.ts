import { defineConfig } from 'tsup'
import { generateTsupOptions, parsePresetOptions } from 'tsup-preset-solid'
import { withSolidV2 } from '../../scripts/tsup-solid-v2'
import type { Options } from 'tsup'

const preset_options = {
  entries: {
    entry: 'src/solid/index.ts',
    dev_entry: true,
    server_entry: true,
  },

  cjs: false,
}

/**
 * Bundles the declarations of each Vite build into one file, as the Solid build does. The types
 * shared by the frameworks then stay private to that file. In a file of their own, which `exports`
 * does not list, TypeScript could not refer to them in the declarations of a package that exports a
 * plugin (TS2742).
 */
const declaration_options = [
  { entry: 'src/react/index.ts', outDir: './dist/react/esm' },
  { entry: 'src/preact/index.ts', outDir: './dist/preact/esm' },
  { entry: 'src/vue/index.ts', outDir: './dist/vue/esm' },
  { entry: 'src/svelte/index.ts', outDir: './dist/svelte/esm' },
  { entry: 'src/angular/index.ts', outDir: './dist/angular/esm' },
  { entry: 'src/solid/class.ts', outDir: './dist/solid-class/esm' },
].map(({ entry, outDir }): Options => ({
  entry: [entry],
  format: 'esm',
  dts: { only: true },
  outDir,
  clean: false,
}))

export default defineConfig(() => {
  const parsed_data = parsePresetOptions(preset_options)
  const tsup_options = withSolidV2(generateTsupOptions(parsed_data))

  return [
    ...tsup_options.map((o) => ({
      ...o,
      outDir: './dist/solid/esm',
      clean: false,
    })),
    ...declaration_options,
  ]
})
