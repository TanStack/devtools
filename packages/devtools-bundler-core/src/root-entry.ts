/**
 * The functions that start an app, by the package that exports them.
 */
const RENDER_FUNCTIONS: Record<string, ReadonlyArray<string>> = {
  preact: ['render', 'hydrate'],
  'preact/compat': ['render', 'hydrate'],
  // Exports the `hydrate` that prerendered Preact apps start with.
  'preact-iso': ['hydrate'],
  // Solid 1 renders from `solid-js/web`, Solid 2 from `@solidjs/web`.
  'solid-js/web': ['render', 'hydrate'],
  '@solidjs/web': ['render', 'hydrate'],
  svelte: ['mount', 'hydrate'],
  vue: ['createApp', 'createSSRApp'],
}

// The document of an SSR app.
const HTML_ELEMENT = /<html[\s>]/i

// The React and TanStack Start entry points.
const ENTRY_POINT = /StartClient|hydrateRoot|createRoot/

const RENDER_PACKAGE = new RegExp(
  `from\\s*['"](?:${Object.keys(RENDER_FUNCTIONS).join('|')})['"]`,
)

const NAMED_IMPORT =
  /\bimport\s*(?:[\w$]+\s*,\s*)?\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/g

/**
 * Patterns of which every root entry file matches at least one. Other files can match too, so use
 * them only to skip files before {@link isRootEntry}.
 */
export const ROOT_ENTRY_PATTERNS: ReadonlyArray<RegExp> = [
  HTML_ELEMENT,
  ENTRY_POINT,
  RENDER_PACKAGE,
]

/**
 * Checks whether a module is a root entry file, which is where the console pipe is injected. In SSR
 * apps this can be a file that runs on both the server and the client.
 * @param code - The code of the module.
 * @returns `true` if the module contains the `<html>` element, a React or TanStack Start entry
 * point, or a call to a function that it imports from Preact, Solid, Svelte or Vue to start an app.
 */
export function isRootEntry(code: string): boolean {
  if (HTML_ELEMENT.test(code) || ENTRY_POINT.test(code)) return true
  if (!RENDER_PACKAGE.test(code)) return false

  for (const [, specifiers = '', source = ''] of code.matchAll(NAMED_IMPORT)) {
    const renderFunctions = RENDER_FUNCTIONS[source]
    if (!renderFunctions) continue

    for (const specifier of specifiers.split(',')) {
      const [imported = '', local = imported] = specifier
        .trim()
        .split(/\s+as\s+/)
      if (renderFunctions.includes(imported) && isCalled(code, local)) {
        return true
      }
    }
  }

  return false
}

/**
 * Checks whether code calls a function by its name. A method with the same name does not count.
 * @param code - The code to search.
 * @param name - The name of the function.
 * @returns `true` if there is a call.
 */
function isCalled(code: string, name: string): boolean {
  return new RegExp(`(?<![\\w$.])${name.replaceAll('$', '\\$')}\\s*\\(`).test(
    code,
  )
}
