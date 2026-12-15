import dayjs from 'dayjs'
import { createSignal } from 'solid-js'

export type TreePath = ReadonlyArray<string | number>
export type TreeNode = { path: TreePath; key?: string | number; value: unknown }
export type Entry = TreeNode & {
  label: string
  safe: boolean
  ancestors: Array<object>
  address: string
}

export function scalar(value: unknown, format?: string) {
  if (value instanceof Date)
    return dayjs(Date.prototype.getTime.call(value)).format(format || 'DDMMMYY')
  if (typeof value === 'function')
    return Function.prototype.toString.call(value)
  if (typeof value === 'bigint') return String(value) + 'n'
  if (typeof value === 'object' && value !== null) return undefined
  return typeof value === 'string' ? '"' + value + '"' : String(value)
}

type Cursor = {
  iterator?: Iterator<unknown>
  failed: boolean
  items: Array<unknown>
  done: boolean
  limit: number
}
function iterable(value: object): value is Iterable<unknown> {
  for (
    let current: object | null = value;
    current;
    current = Object.getPrototypeOf(current)
  ) {
    const descriptor = Object.getOwnPropertyDescriptor(current, Symbol.iterator)
    if (descriptor) return typeof descriptor.value === 'function'
  }
  return false
}

// Check the descriptor first. Read data through the proxy so Solid tracks it.
export function treeProperty(value: object, key: string | number) {
  const descriptor = Object.getOwnPropertyDescriptor(value, key)
  if (!descriptor || !('value' in descriptor)) return
  return { value: Reflect.get(value, key) as unknown }
}

export function editText(value: unknown) {
  const seen = new Set<object>()
  function snapshot(item: unknown): unknown {
    if (item === null || typeof item === 'string' || typeof item === 'boolean')
      return item
    if (
      typeof item === 'number' &&
      Number.isFinite(item) &&
      !Object.is(item, -0)
    )
      return item
    if (typeof item !== 'object' || seen.has(item)) throw new TypeError()
    seen.add(item)
    const array = Array.isArray(item)
    if (
      Object.getPrototypeOf(item) !==
      (array ? Array.prototype : Object.prototype)
    )
      throw new TypeError()
    const keys = Object.keys(item)
    if (Reflect.ownKeys(item).length !== keys.length + (array ? 1 : 0))
      throw new TypeError()
    if (array && keys.length !== item.length) throw new TypeError()
    const entries = keys.map((key, index) => {
      const property = treeProperty(item, key)
      if (!property || (array && key !== String(index))) throw new TypeError()
      return [key, snapshot(property.value)] as const
    })
    return array ? entries.map(([, v]) => v) : Object.fromEntries(entries)
  }
  try {
    return JSON.stringify(snapshot(value), null, 2)
  } catch {
    return undefined
  }
}

export function createReader() {
  const cursors = new WeakMap<object, Cursor>()
  const [revision, refresh] = createSignal(0)
  return function read(node: Entry, size: number) {
    const { value } = node
    if (
      !value ||
      typeof value !== 'object' ||
      value instanceof Date ||
      node.ancestors.includes(value)
    )
      return
    const ancestors = [...node.ancestors, value]
    const array = Array.isArray(value)
    function entry(
      key: string | number,
      item: unknown,
      label = String(key),
      safe = true,
    ): Entry {
      return {
        key,
        value: item,
        label,
        path: [...node.path, key],
        safe: node.safe && safe,
        ancestors,
        address:
          typeof key === 'number'
            ? node.address + '[' + key + ']'
            : (node.address ? node.address + '.' : '') + key,
      }
    }
    const propertyEntry = (key: string | number) => {
      const property = treeProperty(value, key)
      return property
        ? entry(key, property.value)
        : entry(key, '[Accessor]', String(key), false)
    }
    let failed = false
    let entries: Array<Entry>
    let more: (() => void) | undefined
    if (array)
      entries = Array.from({ length: value.length }, (_, i) => propertyEntry(i))
    else if (value instanceof Map)
      entries = Array.from(
        Map.prototype.entries.call(value),
        ([key, item], i) =>
          entry(
            i,
            key !== null && typeof key === 'object'
              ? { key, value: item }
              : item,
            typeof key === 'string' ? key : (scalar(key) ?? 'Key ' + i),
            false,
          ),
      )
    else if (value instanceof Set)
      entries = Array.from(Set.prototype.values.call(value), (item, i) =>
        entry(i, item, String(i), false),
      )
    else if (iterable(value)) {
      revision()
      const batch = Number.isFinite(size) ? size : 50
      let cursor = cursors.get(value)
      if (!cursor) {
        cursor = {
          failed: false,
          items: [],
          done: false,
          limit: batch,
        }
        cursors.set(value, cursor)
      }
      const current = cursor
      if (!current.done) {
        try {
          current.iterator ??= value[Symbol.iterator]()
          while (current.items.length <= current.limit) {
            const next = current.iterator.next()
            if (next.done) {
              current.done = true
              break
            }
            current.items.push(next.value)
          }
        } catch {
          current.failed = true
          current.done = true
        }
      }
      failed = current.failed
      entries = current.items
        .slice(0, current.limit)
        .map((item, i) => entry(i, item, String(i), false))
      if (current.items.length > current.limit)
        more = () => {
          current.limit += batch
          refresh((n) => n + 1)
        }
    } else entries = Object.keys(value).map(propertyEntry)
    return {
      entries,
      failed,
      more,
      list:
        array ||
        value instanceof Set ||
        (!(value instanceof Map) && iterable(value)),
      editable:
        array ||
        (!iterable(value) &&
          (Object.getPrototypeOf(value) === Object.prototype ||
            Object.getPrototypeOf(value) === null)),
    }
  }
}
