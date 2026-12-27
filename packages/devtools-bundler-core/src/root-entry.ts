import { parseSync } from 'oxc-parser'
import { walk } from './ast-utils'
import type { Program } from 'oxc-parser'

/**
 * The functions that start an app, by the package that exports them.
 */
const RENDER_FUNCTIONS = new Map<string, ReadonlyArray<string>>([
  ['preact', ['render', 'hydrate']],
  ['preact/compat', ['render', 'hydrate']],
  // Exports the `hydrate` that Preact apps with server-rendered HTML start with.
  ['preact-iso', ['hydrate']],
  // Solid 1 renders from `solid-js/web`, Solid 2 from `@solidjs/web`.
  ['solid-js/web', ['render', 'hydrate']],
  ['@solidjs/web', ['render', 'hydrate']],
  ['svelte', ['mount', 'hydrate']],
  ['vue', ['createApp', 'createSSRApp']],
])

// The document of an SSR app.
const HTML_ELEMENT = /<html[\s>]/i

// The React and TanStack Start entry points.
const ENTRY_POINT = /StartClient|hydrateRoot|createRoot/

// Only finds the files that are worth parsing, so it can match too much.
const RENDER_PACKAGE = new RegExp(
  `['"](?:${[...RENDER_FUNCTIONS.keys()].join('|')})['"]`,
)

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

  const program = parseModule(code)
  return program !== null && callsRenderFunction(program)
}

/**
 * Parses a module as TSX, or as TypeScript if it has syntax that TSX does not allow, such as
 * `<Type>value`.
 * @param code - The source text, before the framework's own transforms.
 * @returns The AST, or `null` if the code cannot be parsed.
 */
function parseModule(code: string): Program | null {
  for (const lang of ['tsx', 'ts'] as const) {
    try {
      const result = parseSync(`input.${lang}`, code, {
        sourceType: 'module',
        lang,
      })
      if (result.errors.length === 0) return result.program
    } catch {
      // Try the next language
    }
  }
  return null
}

/**
 * Checks whether a module calls one of the {@link RENDER_FUNCTIONS} that it imports.
 * @param program - The AST of the module.
 * @returns `true` if there is a call, either by name or as a method of the imported package.
 */
function callsRenderFunction(program: Program): boolean {
  const functions = new Set<string>()
  // The names of default and namespace imports, with the functions of their package.
  const packages = new Map<string, ReadonlyArray<string>>()

  for (const node of program.body) {
    if (node.type !== 'ImportDeclaration') continue
    const renderFunctions = RENDER_FUNCTIONS.get(node.source.value)
    if (!renderFunctions) continue

    for (const specifier of node.specifiers) {
      if (specifier.type !== 'ImportSpecifier') {
        packages.set(specifier.local.name, renderFunctions)
      } else if (
        specifier.imported.type === 'Identifier' &&
        renderFunctions.includes(specifier.imported.name)
      ) {
        functions.add(specifier.local.name)
      }
    }
  }
  if (functions.size === 0 && packages.size === 0) return false

  let found = false
  walk(program, (node) => {
    if (found) return false
    if (node.type !== 'CallExpression') return
    const { callee } = node
    if (callee.type === 'Identifier') {
      found = functions.has(callee.name)
    } else if (
      callee.type === 'MemberExpression' &&
      callee.object.type === 'Identifier' &&
      callee.property.type === 'Identifier'
    ) {
      found =
        packages.get(callee.object.name)?.includes(callee.property.name) ??
        false
    }
    return
  })
  return found
}
