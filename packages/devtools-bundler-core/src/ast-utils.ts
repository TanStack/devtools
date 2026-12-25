import type { Node } from 'oxc-parser'

/**
 * Cache of keys that hold child nodes (objects/arrays) per AST node type.
 * Since oxc-parser produces AST via JSON.parse, every instance of a given
 * node type has the same set of keys, so we only need to discover them once.
 */
const childKeysCache = new Map<string, Array<string>>()

/**
 * Returns the keys of a node that hold objects or arrays. They are read from the first node of each
 * type and cached, so on a later node of that type a key may hold a primitive instead.
 * @param node - The node whose type is looked up.
 * @returns The keys to visit, without `type`, `start` and `end`.
 */
function getChildKeys(node: Node): Array<string> {
  let keys = childKeysCache.get(node.type)
  if (keys) return keys

  keys = []
  for (const key in node) {
    if (key === 'type' || key === 'start' || key === 'end') continue
    // typeof null === 'object', so nullable node fields get cached too
    if (typeof (node as any)[key] === 'object') {
      keys.push(key)
    }
  }
  childKeysCache.set(node.type, keys)
  return keys
}

/**
 * Iterates over the direct child nodes of an AST node.
 * Uses a per-type cache of which keys hold child nodes to avoid
 * allocating Object.entries() arrays on every call.
 * @param node - The node whose children are visited. It is not visited itself.
 * @param callback - Called with each child. Its return value is ignored.
 */
export function forEachChild(node: Node, callback: (child: Node) => void) {
  const keys = getChildKeys(node)
  for (const key of keys) {
    const value = (node as any)[key]
    // Keys are cached from the first node of a type, so another node of the
    // same type can hold a primitive there (a regex Literal has an object
    // `value`, a string Literal has a string).
    if (value === null || typeof value !== 'object') continue
    if (Array.isArray(value)) {
      for (const item of value) {
        if (typeof item === 'object' && item !== null && 'type' in item) {
          callback(item)
        }
      }
    } else if ('type' in value) {
      callback(value as Node)
    }
  }
}

/**
 * Walks an AST node and all of its descendants, parents before children.
 * @param node - The node to start from, which is visited too.
 * @param visitor - Called with each node and its parent. Return `false` to skip the node's
 * children.
 * @param parentNode - The parent passed to the visitor for `node`. Usually left out for the root.
 */
export function walk(
  node: Node,
  visitor: (node: Node, parentNode?: Node) => unknown,
  parentNode?: Node,
) {
  if (visitor(node, parentNode) === false) return
  forEachChild(node, (child) => walk(child, visitor, node))
}
