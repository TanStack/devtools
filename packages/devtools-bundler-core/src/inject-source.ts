import MagicString from 'magic-string'
import { parseSync } from 'oxc-parser'
import { forEachChild } from './ast-utils'
import { matcher } from './matcher'
import { normalizePath } from './normalize-path'
import { createLocMapper } from './offset-to-loc'
import type {
  JSXElementName,
  JSXOpeningElement,
  Node,
  ParamPattern,
} from 'oxc-parser'
import type { Loc } from './offset-to-loc'

/**
 * Extracts the props name from a function's first parameter.
 * Handles: `(props) => {}`, `({ ...props }) => {}`, `function(props) {}`.
 * @param params - The parameters of the function.
 * @returns The name of the props or rest object, or `null` if there is none.
 */
function getPropsName(params: Array<ParamPattern>): string | null {
  const first = params[0]
  if (!first) return null

  // (props) => {} or function(props) {}
  if (first.type === 'Identifier') return first.name

  // ({ ...rest }) => {} or function({ ...rest }) {}
  if (first.type === 'ObjectPattern') {
    for (const prop of first.properties) {
      if (prop.type === 'RestElement' && prop.argument.type === 'Identifier') {
        return prop.argument.name
      }
    }
  }

  return null
}

/**
 * Returns the name of a JSX element as it is written in the code.
 * @param name - The name node of the element.
 * @returns The name, such as `div`, `Menu.Item` or `svg:path`.
 */
function getNameOfElement(name: JSXElementName): string {
  if (name.type === 'JSXIdentifier') return name.name
  if (name.type === 'JSXMemberExpression') {
    return `${getNameOfElement(name.object)}.${name.property.name}`
  }
  // JSXNamespacedName
  return `${name.namespace.name}:${name.name.name}`
}

/**
 * Checks whether an element should receive `data-tsd-source`. Fragments, ignored elements, elements
 * that already have it and elements that spread the props of their component are skipped.
 * @param node - The opening tag of the element.
 * @param propsName - The name of the props of the enclosing function, or `null` if there is none.
 * @param ignorePatterns - Glob strings or regular expressions for the element names to skip.
 * @returns `true` if the attribute should be added.
 */
function shouldTransform(
  node: JSXOpeningElement,
  propsName: string | null,
  ignorePatterns: Array<string | RegExp>,
): boolean {
  const nameOfElement = getNameOfElement(node.name)

  if (nameOfElement === 'Fragment' || nameOfElement === 'React.Fragment') {
    return false
  }
  if (matcher(ignorePatterns, nameOfElement)) return false

  // Already annotated?
  if (
    node.attributes.some(
      (a) =>
        a.type === 'JSXAttribute' &&
        a.name.type === 'JSXIdentifier' &&
        a.name.name === 'data-tsd-source',
    )
  ) {
    return false
  }

  // Props spread?
  if (
    node.attributes.some(
      (a) =>
        a.type === 'JSXSpreadAttribute' &&
        a.argument.type === 'Identifier' &&
        a.argument.name === propsName,
    )
  ) {
    return false
  }

  return true
}

/**
 * Checks whether a node is a function declaration, function expression or arrow function.
 * @param node - The node to check.
 * @returns `true` if it is one of these. Object and class methods match through the function
 * expression they contain.
 */
function isFunctionLike(node: Node): boolean {
  return (
    node.type === 'FunctionDeclaration' ||
    node.type === 'FunctionExpression' ||
    node.type === 'ArrowFunctionExpression'
  )
}

/**
 * Walks a subtree collecting JSXOpeningElements owned by the current function.
 * Function-like nodes are traversal boundaries so inner components keep their
 * own propsName context and aren't annotated with an outer function's props.
 * @param node - The node to start from.
 * @param out - The array that the elements are added to.
 */
function collectJsx(node: Node, out: Array<JSXOpeningElement>) {
  if (node.type === 'JSXOpeningElement') {
    out.push(node)
    return
  }
  if (isFunctionLike(node)) return
  forEachChild(node, (child) => collectJsx(child, out))
}

/**
 * Walks the AST to find all function-like nodes (in document order).
 * For each, extracts propsName and annotates the JSX elements from its body. JSX outside of
 * functions, or passed directly as an attribute value, is not annotated.
 * @param node - The node to start from.
 * @param annotated - The start offsets of the elements that are already done. New ones are added.
 * @param file - The path to write into the attribute.
 * @param ignorePatterns - Glob strings or regular expressions for the element names to skip.
 * @param offsetToLoc - Converts an offset in the code to a line and column.
 * @param s - The code being edited, which receives the attributes.
 * @param code - The original code. Only passed on to the nested calls.
 * @returns `true` if at least one attribute was added.
 */
function visitFunctions(
  node: Node,
  annotated: Set<number>,
  file: string,
  ignorePatterns: Array<string | RegExp>,
  offsetToLoc: (offset: number) => Loc,
  s: MagicString,
  code: string,
): boolean {
  let didTransform = false

  const processFunction = (params: Array<ParamPattern>, body: Node) => {
    const propsName = getPropsName(params)
    const jsxNodes: Array<JSXOpeningElement> = []
    collectJsx(body, jsxNodes)

    for (const jsx of jsxNodes) {
      if (annotated.has(jsx.start)) continue
      if (!shouldTransform(jsx, propsName, ignorePatterns)) continue

      const loc = offsetToLoc(jsx.start)
      const attrStr = ` data-tsd-source="${file}:${loc.line}:${loc.column + 1}"`

      // Insert before '>' or '/>' at the end of the opening element
      if (jsx.selfClosing) {
        // ends with '/>' — insert before '/>'
        s.appendLeft(jsx.end - 2, attrStr)
      } else {
        // ends with '>' — insert before '>'
        s.appendLeft(jsx.end - 1, attrStr)
      }

      annotated.add(jsx.start)
      didTransform = true
    }
  }

  // Check if this node is a function-like node. Variable-initialized
  // functions (`const Foo = () => {}`) are handled when forEachChild reaches
  // their init, so VariableDeclaration doesn't need a special case here.
  if (
    node.type === 'FunctionDeclaration' ||
    node.type === 'FunctionExpression'
  ) {
    if (node.body) processFunction(node.params, node.body)
  } else if (node.type === 'ArrowFunctionExpression') {
    processFunction(node.params, node.body)
  }

  // Recurse into children to find nested functions
  forEachChild(node, (child) => {
    if (
      visitFunctions(
        child,
        annotated,
        file,
        ignorePatterns,
        offsetToLoc,
        s,
        code,
      )
    ) {
      didTransform = true
    }
  })

  return didTransform
}

/**
 * Adds a `data-tsd-source` attribute with the file, line and column to JSX elements inside
 * functions, so that the source inspector can open them in the editor. JSX passed directly as an
 * attribute value, such as `icon={<Icon />}`, is not annotated.
 * @param code - The code of the module, parsed as TSX.
 * @param id - The module ID. A query is ignored, and paths inside the working directory are
 * shortened.
 * @param ignore - Glob strings or regular expressions for the files and element names to skip. File
 * paths are matched without the working directory but with a leading slash, such as `/src/app.tsx`.
 * @returns The new code and its source map, or `undefined` if nothing was added, the file is
 * ignored or the code cannot be parsed.
 */
export function addSourceToJsx(
  code: string,
  id: string,
  ignore: {
    files?: Array<string | RegExp>
    components?: Array<string | RegExp>
  } = {},
) {
  const filePath = id.split('?')[0]!
  // Normalize filePath before stripping cwd: under Rspack on Windows the module
  // id has backslashes, so comparing against the forward-slashed cwd would fail
  // to strip and leak an absolute path into the injected data-tsd-source attr.
  const location = normalizePath(filePath).replace(
    normalizePath(process.cwd()),
    '',
  )

  const fileIgnored = matcher(ignore.files || [], location)
  if (fileIgnored) return

  try {
    const result = parseSync(filePath, code, {
      sourceType: 'module',
      lang: 'tsx',
    })
    if (result.errors.length > 0) return

    const offsetToLoc = createLocMapper(code)
    const s = new MagicString(code)
    const annotated = new Set<number>()

    const didTransform = visitFunctions(
      result.program,
      annotated,
      location,
      ignore.components || [],
      offsetToLoc,
      s,
      code,
    )

    if (!didTransform) return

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
