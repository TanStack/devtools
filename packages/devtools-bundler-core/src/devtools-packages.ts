/**
 * The packages whose imports are recognized as the devtools.
 */
export const TANSTACK_DEVTOOLS_PACKAGES = [
  '@tanstack/react-devtools',
  '@tanstack/preact-devtools',
  '@tanstack/solid-devtools',
  '@tanstack/vue-devtools',
  '@tanstack/svelte-devtools',
  '@tanstack/angular-devtools',
  '@tanstack/devtools',
] as const

/**
 * Checks whether an import source is one of the {@link TANSTACK_DEVTOOLS_PACKAGES}.
 * @param source - The module specifier of the import.
 * @returns `true` if it is exactly a package name. Subpaths such as `@tanstack/devtools/foo` do not
 * match.
 */
export const isTanStackDevtoolsImport = (source: string): boolean =>
  (TANSTACK_DEVTOOLS_PACKAGES as ReadonlyArray<string>).includes(source)
