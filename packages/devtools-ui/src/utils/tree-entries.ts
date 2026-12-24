import dayjs from 'dayjs'
import { createSignal, onCleanup } from 'solid-js'

/**
 * The property names and indexes that lead from the root of a tree to a value. It is empty for the
 * root.
 */
export type TreePath = ReadonlyArray<string | number>
/**
 * A row of a `JsonTree`, as passed to callbacks such as `filter`, `canEdit` and `renderValue`.
 */
export type TreeNode = {
  /**
   * The path from the root to the value.
   */
  path: TreePath
  /**
   * The last part of the path. For maps, sets and other iterables, it is the position of the item.
   * It is `undefined` for the root.
   */
  key?: string | number
  /**
   * The value at the path. Accessors are not run and hold the text `[Accessor]`, and missing array
   * items hold `[Empty]`. A map entry whose key is an object holds both as `{ key, value }`.
   */
  value: unknown
}
/**
 * A `TreeNode` with what the tree needs to show it and to read its children.
 */
export type Entry = TreeNode & {
  /**
   * The text shown as the key of the row. For a `Map`, it is made from the map's key.
   */
  label: string
  /**
   * Whether the path leads to a plain property all the way down. Accessors, missing array items and
   * the contents of maps, sets and other iterables are not safe, so they get no edit actions.
   */
  safe: boolean
  /**
   * The objects from the root down to the parent, used to detect circular values.
   */
  ancestors: Array<object>
  /**
   * The path written like `user.tags[0]`, which is what `collapsePaths` and `expandPaths` are
   * compared with.
   */
  address: string
}

/**
 * Returns the text that the tree shows for a value without children. Strings are quoted, bigints
 * end in `n`, and functions show their source.
 * @param value - The value to turn into text.
 * @param format - The Day.js format for dates. Defaults to `DDMMMYY`.
 * @returns The text, or `undefined` for objects other than dates.
 */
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
/**
 * Finds a property on an object or its prototypes without running getters.
 * @param value - The object to start from.
 * @param key - The property to look for.
 * @returns The descriptor of the closest match, or `undefined` if there is none.
 */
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

/**
 * Checks whether an object has or inherits a method. A getter does not count, because it is not
 * run.
 * @param value - The object to check.
 * @param key - The name of the method.
 * @returns `true` if the property holds a function.
 */
function hasMethod(value: object, key: PropertyKey) {
  return typeof methodDescriptor(value, key)?.value === 'function'
}

/**
 * Checks whether an object has or inherits a sync or async iterator. A getter counts, because it
 * may supply one.
 * @param value - The object or function to check.
 * @returns `true` if the value may be iterable, which includes arrays, maps and sets.
 */
export function hasCustomIterator(value: object) {
  return [Symbol.iterator, Symbol.asyncIterator].some((key) => {
    const descriptor = methodDescriptor(value, key)
    // A getter may supply an iterator. Checking its value would run user code.
    return (
      descriptor?.get !== undefined || typeof descriptor?.value === 'function'
    )
  })
}

/**
 * Checks whether an object can be read with a sync iterator.
 * @param value - The object to check.
 * @returns `true` if it has a `Symbol.iterator` method.
 */
function iterable(value: object): value is Iterable<unknown> {
  return hasMethod(value, Symbol.iterator)
}

/**
 * Reads an own property without running getters. The value is read through the object itself, so
 * that Solid tracks it when the object is a store proxy.
 * @param value - The object to read from.
 * @param key - The name or index of the property.
 * @returns The value in a wrapper, or `undefined` if the property is missing or an accessor.
 */
export function treeProperty(value: object, key: string | number) {
  const descriptor = Object.getOwnPropertyDescriptor(value, key)
  if (!descriptor || !('value' in descriptor)) return
  return { value: Reflect.get(value, key) as unknown }
}

/**
 * Returns the JSON text used to edit a value, indented by two spaces.
 * @param value - The value to turn into text.
 * @returns The text, or `undefined` if JSON cannot hold the value exactly. That is the case for
 * `undefined`, `NaN`, `-0`, class instances, accessors, sparse arrays and objects that appear more
 * than once.
 */
export function editText(value: unknown) {
  const seen = new Set<object>()
  /**
   * Writes one value and everything in it.
   * @param item - The value to write.
   * @param indent - The indentation of the line the value starts on.
   * @returns The JSON text.
   * @throws {TypeError} If JSON cannot hold the value exactly.
   */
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

/**
 * The children of a value, as returned by `read` from {@link createReader}.
 */
export type TreeEntries = {
  /**
   * The number of children. For an iterable, this is how many of the items read so far may be
   * shown.
   */
  count: number
  /**
   * Whether an iterable threw while it was read. Items read before that are kept.
   */
  failed: boolean
  /**
   * Whether the row uses square brackets instead of braces.
   */
  list: boolean
  /**
   * Whether the value is an array or a plain object, which can be cleared and bulk edited.
   */
  editable: boolean
  /**
   * Returns the children to show. Each call starts again from the first one.
   */
  children: () => Iterable<Entry>
  /**
   * Lets the next page of an iterable be shown. It is `undefined` for other values, and when no
   * further item has been read.
   */
  more?: () => void
  /**
   * Returns one item of an iterable, reading at most one new item from it. The result is
   * `undefined` past the current page or the last item. Only iterables have it.
   */
  step?: (index: number) => Entry | undefined
}

/**
 * Creates the functions that a tree uses to read the children of its rows. Items read from an
 * iterable are kept, so rows and searches that show the same iterable share them.
 *
 * Call it inside a Solid owner: cleaning up the owner closes the iterators that are still open.
 * @returns The `read` function, and `trackSearch`, which keeps iterators open during a search.
 */
export function createReader() {
  const cursors = new WeakMap<object, Cursor>()
  const streams = new WeakMap<Iterator<unknown>, Stream>()
  const pending = new Set<Iterator<unknown>>()
  let paused: Set<Stream> | undefined
  /**
   * Closes the iterator of a stream that no row or search uses anymore. An iterator that was itself
   * the value in the tree is left open, because it belongs to the page.
   * @param stream - The stream to release.
   */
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
  /**
   * Keeps iterators open while a search is paused, because the rest of the search may still reach
   * them.
   * @returns A function that takes whether the search has more to do, and returns the same value.
   * The iterators are released once it gets `false` or the search is cleaned up.
   */
  function trackSearch() {
    const deferred = new Set<Stream>()
    /**
     * Stops keeping iterators open and releases the ones that were kept.
     */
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
  /**
   * Ends an iterator that has not finished by calling its `return` method. Errors from that method
   * are ignored.
   * @param iterator - The iterator to close.
   */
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
  /**
   * Reads the children of a row.
   * @param node - The row to read.
   * @param size - The number of items to read from an iterable at a time. Uses 50 if it is not
   * finite.
   * @param searching - Set this to `true` to read iterables only through `step`, instead of reading
   * a page up front.
   * @returns The children, or `undefined` if the value is not an object, is a date, or is circular.
   */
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
    /**
     * Creates the entry of a child of the row.
     * @param key - The property name or index that is added to the path.
     * @param item - The value of the child.
     * @param label - The text shown as the key. Defaults to `key`.
     * @param safe - Whether `key` leads to a plain property of the value.
     * @returns The entry, which is only safe if the row is safe too.
     */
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
  return { read, trackSearch }
}
