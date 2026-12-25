import MagicString from 'magic-string'
import { parseSync } from 'oxc-parser'
import { walk } from './ast-utils'
import { isTanStackDevtoolsImport } from './devtools-packages'
import type { JSXElement, JSXOpeningElement } from 'oxc-parser'

/**
 * Extracts the names of the components, functions and variables used in the `plugins` prop of a
 * devtools element. Only array literals are read.
 * @param opening - The opening tag of the devtools element.
 * @returns The names in the order they are used, which may contain duplicates.
 */
function getPluginReferences(opening: JSXOpeningElement): Array<string> {
  const refs: Array<string> = []

  for (const attr of opening.attributes) {
    if (attr.type !== 'JSXAttribute') continue
    if (attr.name.type !== 'JSXIdentifier' || attr.name.name !== 'plugins')
      continue
    if (
      !attr.value ||
      attr.value.type !== 'JSXExpressionContainer' ||
      attr.value.expression.type !== 'ArrayExpression'
    )
      continue

    for (const el of attr.value.expression.elements) {
      if (!el) continue

      // handle plugins={[myPlugin]} and plugins={[myPlugin()]}
      if (el.type === 'Identifier') {
        refs.push(el.name)
        continue
      }
      if (el.type === 'CallExpression' && el.callee.type === 'Identifier') {
        refs.push(el.callee.name)
        continue
      }

      if (el.type !== 'ObjectExpression') continue

      for (const prop of el.properties) {
        if (
          prop.type !== 'Property' ||
          prop.key.type !== 'Identifier' ||
          prop.key.name !== 'render'
        )
          continue

        const value = prop.value

        // handle <ReactRouterPanel />
        if (
          value.type === 'JSXElement' &&
          value.openingElement.name.type === 'JSXIdentifier'
        ) {
          refs.push(value.openingElement.name.name)
        }
        // handle () => <ReactRouterPanel />
        else if (
          value.type === 'ArrowFunctionExpression' ||
          value.type === 'FunctionExpression'
        ) {
          const body = value.body
          if (
            body &&
            body.type === 'JSXElement' &&
            body.openingElement.name.type === 'JSXIdentifier'
          ) {
            refs.push(body.openingElement.name.name)
          }
        }
        // handle render: SomeComponent
        else if (value.type === 'Identifier') {
          refs.push(value.name)
        }
        // handle render: someFunction()
        else if (
          value.type === 'CallExpression' &&
          value.callee.type === 'Identifier'
        ) {
          refs.push(value.callee.name)
        }
      }
    }
  }

  return refs
}

/**
 * Removes the TanStack devtools imports and elements from a module, along with named imports that
 * were only used in their `plugins` prop. Elements that are not direct children of another JSX
 * element or fragment become `null`.
 * @param code - The code of the module, parsed as TSX.
 * @param id - The module ID. A query is ignored.
 * @returns The new code and its source map, or `undefined` if the module imports nothing from the
 * devtools or cannot be parsed.
 */
export function removeDevtools(code: string, id: string) {
  const filePath = id.split('?')[0]!

  try {
    const result = parseSync(filePath, code, {
      sourceType: 'module',
      lang: 'tsx',
    })
    if (result.errors.length > 0) return

    const s = new MagicString(code)
    const devtoolsNames = new Set<string>()
    const pluginRefs: Array<string> = []
    const removedElements = new Set<JSXElement>()

    // Pass 1: Collect devtools import names and mark for removal
    walk(result.program, (node) => {
      if (
        node.type === 'ImportDeclaration' &&
        isTanStackDevtoolsImport(node.source.value)
      ) {
        for (const spec of node.specifiers) {
          devtoolsNames.add(spec.local.name)
        }
        let end = node.end
        if (code[end] === '\n') end++
        s.remove(node.start, end)
      }
    })

    if (devtoolsNames.size === 0) return

    // Pass 2: Find and remove devtools JSX elements, collect plugin references.
    walk(result.program, (node, parentNode) => {
      if (node.type !== 'JSXElement') return

      const opening = node.openingElement
      let matches = false

      if (
        opening.name.type === 'JSXIdentifier' &&
        devtoolsNames.has(opening.name.name)
      ) {
        matches = true
      } else if (
        opening.name.type === 'JSXMemberExpression' &&
        opening.name.object.type === 'JSXIdentifier' &&
        devtoolsNames.has(opening.name.object.name)
      ) {
        matches = true
      }

      if (!matches) return

      removedElements.add(node)
      pluginRefs.push(...getPluginReferences(opening))

      /**
       * Devtools nodes can be removed safely when nested in JSX.
       * In all other contexts, replace them with `null` to avoid leaving invalid syntax.
       */
      if (
        parentNode?.type === 'JSXElement' ||
        parentNode?.type === 'JSXFragment'
      ) {
        let end = node.end
        if (code[end] === '\n') end++
        s.remove(node.start, end)
      } else {
        s.overwrite(node.start, node.end, 'null')
      }
    })

    // Pass 3: Remove plugin imports that are no longer referenced
    if (pluginRefs.length > 0) {
      const retainedNames = new Set<string>()
      walk(result.program, (node) => {
        if (node.type === 'ImportDeclaration') return false
        if (node.type === 'JSXElement' && removedElements.has(node))
          return false
        // Keep the import whenever the name might still refer to its binding.
        if (node.type === 'Identifier' || node.type === 'JSXIdentifier') {
          retainedNames.add(node.name)
        }
        return undefined
      })

      walk(result.program, (node) => {
        if (node.type !== 'ImportDeclaration') return
        if (isTanStackDevtoolsImport(node.source.value)) return

        const toRemove = node.specifiers.filter(
          (spec) =>
            spec.type === 'ImportSpecifier' &&
            pluginRefs.includes(spec.local.name) &&
            !retainedNames.has(spec.local.name),
        )

        if (toRemove.length === 0) return

        const remaining = node.specifiers.filter(
          (spec) => !toRemove.includes(spec),
        )

        if (remaining.length === 0) {
          let end = node.end
          if (code[end] === '\n') end++
          s.remove(node.start, end)
        } else {
          const specTexts: Array<string> = []
          const named: Array<string> = []
          for (const spec of remaining) {
            const specText = code.slice(spec.start, spec.end)
            if (spec.type === 'ImportSpecifier') {
              named.push(specText)
            } else {
              specTexts.push(specText)
            }
          }
          if (named.length > 0) specTexts.push(`{ ${named.join(', ')} }`)
          const sourceText = code.slice(node.source.start, node.end)
          s.overwrite(
            node.start,
            node.end,
            `import ${specTexts.join(', ')} from ${sourceText}`,
          )
        }
      })
    }

    if (!s.hasChanged()) return

    return {
      code: s.toString(),
      map: s.generateMap({
        source: filePath,
        file: id,
        includeContent: true,
      }),
    }
  } catch (e) {
    return
  }
}
