import { parseSync } from 'oxc-parser'

/**
 * Adds an import that runs before the other imports of a module. It goes after directives such as
 * `'use client'`, and on an existing line, so the lines of the module stay in place.
 * @param code - The code of the module.
 * @param id - The module ID. It has to end with the file extension.
 * @param source - The module to import.
 * @returns The new code, or `undefined` if nothing runs in the module or the code cannot be parsed.
 */
export function prependImport(
  code: string,
  id: string,
  source: string,
): string | undefined {
  try {
    const { program, errors } = parseSync(id, code, {
      sourceType: 'module',
      // JavaScript files can contain JSX. In TypeScript only `.tsx` files can.
      lang: id.endsWith('.tsx') ? 'tsx' : /ts$/.test(id) ? 'ts' : 'jsx',
    })
    if (errors.length > 0) return

    const isDirective = (node: (typeof program.body)[number]) =>
      'directive' in node && !!node.directive
    const index = program.body.findIndex((node) => !isDirective(node))
    if (index === -1) return

    // Not the start of the first statement, which leaves out its decorators.
    let start = program.hashbang ? code.indexOf('\n') + 1 : 0
    let separator = ''
    const directive = program.body[index - 1]
    if (directive) {
      start = directive.end
      // A directive can end without a semicolon.
      if (code[start - 1] !== ';') separator = ';'
    }
    return `${code.slice(0, start)}${separator}import '${source}';${code.slice(start)}`
  } catch {
    return
  }
}
