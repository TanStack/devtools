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

type Stream = {
  iterator?: Iterator<unknown>
  failed: boolean
  items: Array<unknown>
  done: boolean
  borrowed: boolean
  cursors: number
}
type Cursor = {
  stream: Stream
  batch: number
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
  const streams = new WeakMap<Iterator<unknown>, Stream>()
  const pending = new Set<Iterator<unknown>>()
  let paused: Set<Stream> | undefined
  function release(stream: Stream) {
    const iterator = stream.iterator
    if (
      iterator &&
      streams.get(iterator) === stream &&
      !stream.cursors &&
      !stream.borrowed
    )
      close(iterator)
  }
  function trackSearch() {
    const deferred = new Set<Stream>()
    function finish() {
      if (paused === deferred) paused = undefined
      if (!deferred.size) return
      // Let a replacement search claim these streams in the same update.
      const retired = [...deferred]
      deferred.clear()
      queueMicrotask(() => {
        for (const stream of retired) release(stream)
      })
    }
    onCleanup(finish)
    return (remaining: boolean) => {
      if (remaining) paused = deferred
      else finish()
      return remaining
    }
  }
  function close(iterator: Iterator<unknown>) {
    const stream = streams.get(iterator)
    streams.delete(iterator)
    if (!pending.delete(iterator)) return
    if (stream) stream.done = true
    try {
      const finish = iterator.return
      if (typeof finish === 'function') Reflect.apply(finish, iterator, [])
    } catch {
      // One failed close must not prevent the other iterators from closing.
    }
  }
  onCleanup(() => {
    for (const iterator of pending) close(iterator)
  })
  const [revision, refresh] = createSignal(0)
  function read(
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
          stream: {
            failed: false,
            items: [],
            done: false,
            borrowed: false,
            cursors: 1,
          },
          batch,
          users: 0,
          limit: batch,
        }
        cursors.set(value, cursor)
        // Search can pause before the first pull. Claim the iterator now so
        // retiring another cursor cannot close it during that pause.
        try {
          const iterator = value[Symbol.iterator]()
          const shared = streams.get(iterator)
          if (shared) {
            paused?.delete(shared)
            cursor.stream = shared
            shared.cursors++
          } else {
            streams.set(iterator, cursor.stream)
            cursor.stream.iterator = iterator
            pending.add(iterator)
          }
          if (Object.is(iterator, value)) {
            cursor.stream.borrowed = true
            pending.delete(iterator)
          }
        } catch {
          cursor.stream.failed = true
          cursor.stream.done = true
        }
      }
      if (cursor.batch !== batch) {
        cursor.batch = batch
        cursor.limit = batch
      }
      const current = cursor
      current.users++
      onCleanup(() => {
        if (--current.users) return
        // Another row or search can claim this cursor in the same update.
        queueMicrotask(() => {
          if (current.users || cursors.get(value) !== current) return
          const stream = current.stream
          if (stream.borrowed && Object.is(stream.iterator, value)) return
          cursors.delete(value)
          if (--stream.cursors === 0 && stream.iterator && !stream.borrowed) {
            // A later batch may encounter this iterator directly.
            if (paused) {
              try {
                if (iterable(stream.iterator)) {
                  paused.add(stream)
                  return
                }
              } catch {
                // A proxy can reject descriptor lookups during cleanup.
              }
            }
            release(stream)
          }
        })
      })
      const pull = () => {
        const stream = current.stream
        try {
          const next = stream.iterator!.next()
          if (!next.done) {
            stream.items.push(next.value)
            return
          }
        } catch {
          stream.failed = true
        }
        stream.done = true
        if (stream.iterator) pending.delete(stream.iterator)
      }
      let limit = current.limit
      if (!searching) {
        while (!current.stream.done && current.stream.items.length <= limit)
          pull()
      }
      return {
        get count() {
          return Math.min(current.stream.items.length, limit)
        },
        get failed() {
          return current.stream.failed
        },
        list: true,
        editable: false,
        children: function* () {
          for (let i = 0; i < Math.min(current.stream.items.length, limit); i++)
            yield entry(i, current.stream.items[i], String(i), false)
        },
        // Each step consumes at most one read, including the page lookahead.
        step(index: number) {
          if (!current.stream.done && index === current.stream.items.length)
            pull()
          if (index < limit && index < current.stream.items.length)
            return entry(
              index,
              current.stream.items[index],
              String(index),
              false,
            )
          return undefined
        },
        get more() {
          if (current.stream.items.length <= limit) return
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
  // Callers run `read` in their own tracked scopes.
  // oxlint-disable-next-line solid/reactivity
  return Object.assign(read, { trackSearch })
}
