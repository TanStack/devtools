import dayjs from 'dayjs'
import { createSignal, onCleanup } from 'solid-js'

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
  borrowed: boolean
  users: number
  limit: number
}
function methodDescriptor(value: object, key: PropertyKey) {
  for (
    let current: object | null = value;
    current;
    current = Object.getPrototypeOf(current)
  ) {
    const descriptor = Object.getOwnPropertyDescriptor(current, key)
    if (descriptor) return descriptor
  }
  return undefined
}

function hasMethod(value: object, key: PropertyKey) {
  return typeof methodDescriptor(value, key)?.value === 'function'
}

export function hasCustomIterator(value: object) {
  return [Symbol.iterator, Symbol.asyncIterator].some((key) => {
    const descriptor = methodDescriptor(value, key)
    // A getter may supply an iterator. Checking its value would run user code.
    return (
      descriptor?.get !== undefined || typeof descriptor?.value === 'function'
    )
  })
}

function iterable(value: object): value is Iterable<unknown> {
  return hasMethod(value, Symbol.iterator)
}

// Check the descriptor first. Read data through the proxy so Solid tracks it.
export function treeProperty(value: object, key: string | number) {
  const descriptor = Object.getOwnPropertyDescriptor(value, key)
  if (!descriptor || !('value' in descriptor)) return
  return { value: Reflect.get(value, key) as unknown }
}

export function editText(value: unknown) {
  const seen = new Set<object>()
  function snapshot(item: unknown, indent: string): string {
    if (item === null || typeof item === 'string' || typeof item === 'boolean')
      return JSON.stringify(item)
    if (
      typeof item === 'number' &&
      Number.isFinite(item) &&
      !Object.is(item, -0)
    )
      return Number.isInteger(item) ? BigInt(item).toString() : String(item)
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
    if (!keys.length) return array ? '[]' : '{}'
    const childIndent = indent + '  '
    const entries = keys.map((key, index) => {
      const property = treeProperty(item, key)
      if (!property || (array && key !== String(index))) throw new TypeError()
      const prefix = array ? '' : JSON.stringify(key) + ': '
      return childIndent + prefix + snapshot(property.value, childIndent)
    })
    const body = '\n' + entries.join(',\n') + '\n' + indent
    return array ? '[' + body + ']' : '{' + body + '}'
  }
  try {
    return snapshot(value, '')
  } catch {
    return undefined
  }
}

export type TreeEntries = {
  count: number
  failed: boolean
  list: boolean
  editable: boolean
  children: () => Iterable<Entry>
  more?: () => void
  step?: (index: number) => Entry | undefined
}

export function createReader() {
  const cursors = new WeakMap<object, Cursor>()
  const pending = new Set<Iterator<unknown>>()
  function close(iterator: Iterator<unknown>) {
    if (!pending.delete(iterator)) return
    try {
      if (hasMethod(iterator, 'return')) iterator.return?.()
    } catch {
      // One failed close must not prevent the other iterators from closing.
    }
  }
  onCleanup(() => {
    for (const iterator of pending) close(iterator)
  })
  const [revision, refresh] = createSignal(0)
  return function read(
    node: Entry,
    size: number,
    searching = false,
  ): TreeEntries | undefined {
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
        : entry(
            key,
            Object.prototype.hasOwnProperty.call(value, key)
              ? '[Accessor]'
              : '[Empty]',
            String(key),
            false,
          )
    }
    let count: number
    let children: () => Iterable<Entry>
    if (array) {
      count = value.length
      children = function* () {
        for (let i = 0; i < count; i++) yield propertyEntry(i)
      }
    } else if (value instanceof Map) {
      try {
        count = Reflect.get(Map.prototype, 'size', value)
      } catch {
        return {
          count: 0,
          children: () => [],
          failed: false,
          list: false,
          editable: false,
        }
      }
      children = function* () {
        let i = 0
        for (const [key, item] of Map.prototype.entries.call(value)) {
          yield entry(
            i,
            key !== null && typeof key === 'object'
              ? { key, value: item }
              : item,
            typeof key === 'string' ? key : (scalar(key) ?? 'Key ' + i),
            false,
          )
          i++
        }
      }
    } else if (value instanceof Set) {
      try {
        count = Reflect.get(Set.prototype, 'size', value)
      } catch {
        return {
          count: 0,
          children: () => [],
          failed: false,
          list: false,
          editable: false,
        }
      }
      children = function* () {
        let i = 0
        for (const item of Set.prototype.values.call(value)) {
          yield entry(i, item, String(i), false)
          i++
        }
      }
    } else if (iterable(value)) {
      if (!searching) revision()
      const batch = Number.isFinite(size) ? size : 50
      let cursor = cursors.get(value)
      if (!cursor) {
        cursor = {
          failed: false,
          items: [],
          done: false,
          borrowed: false,
          users: 0,
          limit: batch,
        }
        cursors.set(value, cursor)
      }
      const current = cursor
      current.users++
      onCleanup(() => {
        if (--current.users) return
        // Another row or search can claim this cursor in the same update.
        queueMicrotask(() => {
          if (current.users || cursors.get(value) !== current) return
          if (current.borrowed) return
          cursors.delete(value)
          if (current.iterator) close(current.iterator)
        })
      })
      const pull = () => {
        try {
          if (!current.iterator) {
            current.iterator = value[Symbol.iterator]()
            current.borrowed = Object.is(current.iterator, value)
            if (!current.borrowed) pending.add(current.iterator)
          }
          const next = current.iterator.next()
          if (!next.done) {
            current.items.push(next.value)
            return
          }
        } catch {
          current.failed = true
        }
        current.done = true
        if (current.iterator) pending.delete(current.iterator)
        current.iterator = undefined
      }
      let limit = current.limit
      if (!searching) {
        while (!current.done && current.items.length <= limit) pull()
      }
      return {
        get count() {
          return Math.min(current.items.length, limit)
        },
        get failed() {
          return current.failed
        },
        list: true,
        editable: false,
        children: function* () {
          for (let i = 0; i < Math.min(current.items.length, limit); i++)
            yield entry(i, current.items[i], String(i), false)
        },
        // Each step consumes at most one read, including the page lookahead.
        step(index: number) {
          if (!current.done && index === current.items.length) pull()
          if (index < limit && index < current.items.length)
            return entry(index, current.items[index], String(index), false)
          return undefined
        },
        get more() {
          if (current.items.length <= limit) return
          return () => {
            limit += batch
            current.limit = Math.max(current.limit, limit)
            if (!searching) refresh((n) => n + 1)
          }
        },
      }
    } else {
      const keys = Object.keys(value)
      count = keys.length
      children = function* () {
        for (const key of keys) yield propertyEntry(key)
      }
    }
    return {
      count,
      children,
      failed: false,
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
