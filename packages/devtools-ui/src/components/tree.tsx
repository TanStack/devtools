import {
  For,
  Show,
  createEffect,
  createMemo,
  createReaction,
  createSignal,
  flush,
  getOwner,
  onCleanup,
  runWithOwner,
  untrack,
} from 'solid-js'
import { createStyles } from '../styles/use-styles'
import {
  createReader,
  editText,
  scalar,
  treeProperty,
} from '../utils/tree-entries'
import { CopyButton } from './copy-button'
import type { JSX } from '@solidjs/web'
import type { CollapsiblePaths } from '../utils/deep-keys'
import type {
  Entry,
  TreeEntries,
  TreeNode,
  TreePath,
} from '../utils/tree-entries'

export type { TreeNode, TreePath }

/**
 * The child rows that a search or filter shows for each entry, and what was read of its children.
 * Only `rows` is reactive, so read it together with `data` to keep both up to date.
 */
type SearchRows = WeakMap<
  Entry,
  { rows: () => Array<Entry>; data: () => TreeEntries }
>

/**
 * The changes that `canEdit` can allow or refuse.
 */
type Action = 'edit' | 'delete' | 'clear' | 'bulk'
/**
 * The props accepted by `JsonTree`, apart from `value`.
 */
type Options = {
  /**
   * Set this to `true` to add a copy button to every row.
   * @defaultValue false
   */
  copyable?: boolean
  /**
   * The number of levels below the root that start expanded. With 0, only the root does.
   * @defaultValue 1
   */
  defaultExpansionDepth?: number
  /**
   * The paths that start collapsed.
   */
  collapsePaths?: Array<string>
  /**
   * The paths that start expanded.
   */
  expandPaths?: Array<string>
  /**
   * How values are formatted. `dateFormat` is the Day.js format for dates, `DDMMMYY` by default.
   * Searches match the formatted text.
   */
  config?: { dateFormat?: string }
  /**
   * The label of the root, which has none by default.
   */
  label?: string
  /**
   * Renders the label of a row. Return `undefined` to keep the default label.
   */
  renderLabel?: (node: TreeNode) => JSX.Element
  /**
   * Renders the value of a row. For values that can be expanded, the result is shown in front of the
   * default content instead of replacing it. Dates and circular objects cannot be expanded. Return
   * `undefined` to keep the default.
   */
  renderValue?: (node: TreeNode) => JSX.Element
  /**
   * The number of children that a row shows before a "Show more" button. All of them are shown by
   * default, except for custom iterables, which are read 50 items at a time.
   */
  pageSize?: number
  /**
   * Decides which rows are shown. The parents of a matching row stay visible, but its children have
   * to match as well. With `search`, rows have to match both.
   */
  filter?: (node: TreeNode) => boolean
  /**
   * Shows only the rows whose label or text contains this, ignoring case, along with their parents.
   * Matches are marked, and rows start expanded while it is set. Large values are searched in
   * steps, with a "Continue search" button.
   */
  search?: string
  /**
   * The identity of what is shown. When it changes, open editors close and rows go back to their
   * first page.
   */
  editKey?: string | number
  /**
   * Decides whether an action is offered on a row. It is only asked about actions whose callback is
   * set. All of them are offered by default.
   */
  canEdit?: (node: TreeNode, action: Action) => boolean
  /**
   * Adds an "Edit" button to strings, finite numbers, booleans and `null`, and is called with the
   * path and the new value on save. The contents of maps, sets and other iterables do not get one.
   * The tree does not change the data itself, so update `value` here.
   */
  onEdit?: (path: TreePath, next: unknown) => void
  /**
   * Adds a "Delete" button to every row except the root and the contents of maps, sets and other
   * iterables, and is called with the path when it is clicked.
   */
  onDelete?: (path: TreePath) => void
  /**
   * Adds a "Clear" button to arrays and plain objects, and is called with the path when it is
   * clicked. The contents of maps, sets and other iterables do not get one.
   */
  onClear?: (path: TreePath) => void
  /**
   * Adds a "Bulk edit" button to arrays and plain objects, unless the rows read so far contain
   * something that JSON cannot hold, and is called with the path and the new value on save. The new
   * value can be any JSON value. The contents of maps, sets and other iterables do not get one.
   */
  onBulkEdit?: (path: TreePath, next: unknown) => void
}
/**
 * Renders a value as a tree that can be expanded, searched and edited. Accessors are shown as
 * `[Accessor]` instead of being run, and circular references as `[Circular]`.
 * @param props - The props accepted by `JsonTree`.
 * @returns The row of the root, which contains all others.
 * @example
 * ```tsx
 * import { JsonTree } from '@tanstack/devtools-ui'
 *
 * const state = { user: { name: 'Ada', tags: ['admin'] } }
 *
 * function UserState() {
 *   return <JsonTree value={state} copyable expandPaths={['user.tags']} />
 * }
 * ```
 */
export function JsonTree<TData, TName extends CollapsiblePaths<TData>>(
  props: Omit<Options, 'collapsePaths' | 'expandPaths'> & {
    /**
     * The value to show. Changes in a Solid store are followed.
     */
    value: TData
    /**
     * The paths that start collapsed, such as `user.tags[0]`. They win over `expandPaths` and
     * `defaultExpansionDepth`, but not over rows that the user toggled.
     */
    collapsePaths?: Array<TName>
    /**
     * The paths that start expanded, together with all of their parents.
     */
    expandPaths?: Array<TName>
  },
) {
  const { read, trackSearch } = createReader()
  const expansion = new Map<string, boolean>()
  const root = createMemo<Entry>(() => ({
    value: props.value,
    path: [],
    ancestors: [],
    address: '',
    label: props.label ?? '',
    safe: true,
  }))
  const [revision, reset] = createSignal(0)
  const normalizedSize = createMemo(() => pageSize(props))
  const search = createMemo(() => {
    const term = props.search?.toLowerCase() ?? ''
    const filter = props.filter
    if (!term && !filter) return
    revision()
    const owner = getOwner()
    const size = normalizedSize()
    const updatePause = trackSearch()
    const format = props.config?.dateFormat
    const matches: SearchRows = new WeakMap()
    const changed = new Set<() => void>()
    const misses = new WeakSet<object>()
    /**
     * Creates the search state of a row and starts reading its children.
     * @param node - The row to search.
     * @returns The search state.
     */
    function frame(node: Entry) {
      const data = read(node, size, true)
      const rows: Array<Entry> = []
      const [entries, setEntries] = createSignal(rows)
      const result = {
        node,
        data,
        rows,
        publish: () => setEntries([...rows]),
        children: data?.children()[Symbol.iterator](),
        index: 0,
        remaining: data?.step ? Infinity : (data?.count ?? 0),
        included: false,
        cyclic: node.ancestors.some((a) => a === node.value),
      }
      /**
       * Shows the next page of an iterable, and searches it before the rest of the tree.
       */
      function showMore() {
        if (result.remaining || !data?.more) return
        data.more()
        result.remaining = Infinity
        result.included = false
        // Search this page first, then continue the previous branch.
        paused.push({ stack, visibleDepth, reveal })
        stack = [result]
        visibleDepth = 0
        reveal = false
        resume()
      }
      if (data)
        matches.set(node, {
          rows: entries,
          data: () => ({
            ...data,
            more: !result.remaining && data.more ? showMore : undefined,
          }),
        })
      return result
    }
    type Frame = ReturnType<typeof frame>
    const paused: Array<{
      stack: Array<Frame>
      visibleDepth: number
      reveal: boolean
    }> = []
    let stack = [frame(root())]
    let visibleDepth = 0
    let reveal = false
    /**
     * Continues the search until 200 rows were checked or 200 rows were added.
     * @returns `true` if there is more to search.
     */
    function advance() {
      let budget = 200
      let rowsLeft = 200
      while (stack.length || paused.length) {
        if (!stack.length) {
          const previous = paused.pop()!
          stack = previous.stack
          visibleDepth = previous.visibleDepth
          reveal = previous.reveal
          continue
        }
        // A match can have ancestors from earlier batches. Limit new rows too.
        while (reveal && visibleDepth < stack.length - 1) {
          if (!rowsLeft--) return true
          const ancestor = stack[visibleDepth++]!
          const current = stack[visibleDepth]!
          current.included = true
          ancestor.rows.push(current.node)
          changed.add(ancestor.publish)
        }
        reveal = false
        const parent = stack[stack.length - 1]!
        if (!parent.remaining) {
          stack.pop()
          if (parent.included) visibleDepth--
          const value = parent.node.value
          if (parent.cyclic && stack.length)
            stack[stack.length - 1]!.cyclic = true
          // Only reuse a complete miss. Cycles and filters can depend on the path.
          if (
            stack.length &&
            !filter &&
            !parent.cyclic &&
            !parent.included &&
            value &&
            typeof value === 'object'
          )
            misses.add(value)
          continue
        }
        if (!budget--) return true
        const data = parent.data!
        const node = data.step
          ? data.step(parent.index)
          : (parent.children!.next().value as Entry | undefined)
        if (data.step) changed.add(parent.publish)
        if (!node) {
          reveal = Boolean(data.failed || data.more)
          parent.remaining = 0
          continue
        }
        parent.remaining--
        parent.index++
        const hit =
          (!filter || filter(node)) &&
          (!term ||
            node.label.toLowerCase().includes(term) ||
            entryText(node, format)?.toLowerCase().includes(term))
        if (
          !hit &&
          node.value &&
          typeof node.value === 'object' &&
          misses.has(node.value)
        )
          continue
        const child = frame(node)
        stack.push(child)
        reveal = Boolean(hit)
      }
      return false
    }
    const [more, setMore] = createSignal(updatePause(advance()))
    changed.clear()
    /**
     * Runs the next step of a paused search and shows the rows it found.
     */
    function resume() {
      // Track reads from each batch until the search changes.
      let remaining = false
      runWithOwner(owner, () => {
        const track = createReaction(() => {
          reset((n) => n + 1)
        })
        track(() => {
          remaining = updatePause(advance())
        })
      })
      for (const publish of changed) publish()
      changed.clear()
      setMore(remaining)
    }
    return { matches, more, resume }
  })
  return (
    <Row
      expansion={expansion}
      options={props}
      read={read}
      node={root()}
      matches={search()?.matches}
      resume={search()?.more() ? search()?.resume : undefined}
    />
  )
}

/**
 * Returns the number of children to show at a time.
 * @param opts - The options of the tree.
 * @returns The page size rounded down, or `Infinity` if it is not set or below 1.
 */
function pageSize(opts: Options) {
  return opts.pageSize && opts.pageSize >= 1
    ? Math.floor(opts.pageSize)
    : Infinity
}
/**
 * Returns the text shown as the value of a row.
 * @param node - The row.
 * @param format - The Day.js format for dates.
 * @returns The text, or `undefined` for objects other than dates.
 */
function entryText(node: Entry, format?: string) {
  return node.ancestors.some((a) => a === node.value)
    ? '[Circular]'
    : scalar(node.value, format)
}

/**
 * Marks every match of a search in a text, ignoring case.
 * @param text - The text to search.
 * @param query - The text to look for.
 * @returns The text unchanged if nothing matches, or its parts with the matches in `mark` elements.
 */
function highlight(text: string, query: string) {
  if (!query) return text
  const parts: Array<JSX.Element> = []
  const lower = text.toLowerCase()
  const term = query.toLowerCase()
  let index = lower.indexOf(term)
  if (index < 0) return text

  // A single character such as ? can occupy two positions in lowercase text.
  const offsets: Array<number> = []
  if (lower.length !== text.length) {
    for (let i = 0; i < text.length; i++) {
      for (let j = 0; j < text[i]!.toLowerCase().length; j++) offsets.push(i)
    }
  }
  let start = 0
  let markStart = 0
  while (index !== -1) {
    const last = index + term.length - 1
    const from = offsets[index] ?? index
    const end = (offsets[last] ?? last) + 1
    if (from >= start) {
      if (start) parts.push(<mark>{text.slice(markStart, start)}</mark>)
      parts.push(text.slice(start, from))
      markStart = from
    }
    start = end
    index = lower.indexOf(term, last + 1)
  }
  return [
    ...parts,
    <mark>{text.slice(markStart, start)}</mark>,
    text.slice(start),
  ]
}

/**
 * Renders a value of the tree with its label and actions, and its children while it is expanded.
 * @param props - The props accepted by `Row`.
 * @returns The element with the label, the value and the rows of the children.
 */
function Row(props: {
  /**
   * Called with 1 when the value cannot be bulk edited, and with -1 when it can be again. The
   * parent cannot be bulk edited meanwhile.
   */
  reportInvalid?: (delta: number) => void
  /**
   * Continues a paused search. Only the root gets it, and only while there is more to search.
   */
  resume?: () => void
  /**
   * The rows found by the current search or filter. It is `undefined` when there is none.
   */
  matches?: SearchRows
  /**
   * Whether rows were expanded or collapsed by the user, by path. It is shared by the whole tree.
   */
  expansion: Map<string, boolean>
  /**
   * The entry to show.
   */
  node: Entry
  /**
   * The props of the tree.
   */
  options: Options & { value: unknown }
  /**
   * Reads the children of an entry.
   */
  read: ReturnType<typeof createReader>['read']
}) {
  // Break long paths into separate Solid updates before the call stack fills.
  // A mounted row keeps its path, so its depth never changes.
  const depth = untrack(() => props.node.path.length)
  const startsReady = depth === 0 || depth % 24 !== 0
  const [ready, setReady] = createSignal(startsReady)
  if (!startsReady) {
    let disposed = false
    onCleanup(() => {
      disposed = true
    })
    queueMicrotask(() => {
      if (!disposed) setReady(true)
    })
  }
  // The same map and props object for the whole tree.
  const expansion = untrack(() => props.expansion)
  const opts = untrack(() => props.options)
  const styles = createStyles()
  const tree = () => styles().tree
  const root = () => !props.node.path.length
  const size = createMemo(() => pageSize(opts))
  const result = createMemo(() => {
    const match = props.matches?.get(props.node)
    // `data` is not reactive. Reading `rows` here updates both after each batch.
    return match && { rows: match.rows(), data: match.data() }
  })
  const data = createMemo(() =>
    props.matches ? result()?.data : props.read(props.node, size()),
  )
  const query = () => opts.search ?? ''
  const target = createMemo(() => props.node.value)
  const pathKey = createMemo(() => JSON.stringify(props.node.path))
  const entries = createMemo(() =>
    props.matches
      ? (result()?.rows ?? [])
      : Array.from(data()?.children() ?? []),
  )
  // Use only entries the tree has read. Check the full value on click.
  const [invalidChildren, setInvalidChildren] = createSignal(0)
  const reportInvalid = (delta: number) => setInvalidChildren((n) => n + delta)
  const invalidBulk = createMemo(() => {
    if (!opts.onBulkEdit) return false
    if (invalidChildren()) return true
    return entries().some(({ safe, value, ancestors }) => {
      if (!safe) return true
      if (value === null || typeof value !== 'object')
        return editText(value) === undefined
      return (
        ancestors.includes(value) ||
        Object.getPrototypeOf(value) !==
          (Array.isArray(value) ? Array.prototype : Object.prototype)
      )
    })
  })
  createEffect(invalidBulk, (invalid) => {
    if (!invalid || !props.reportInvalid) return
    const report = props.reportInvalid
    report(1)
    return () => report(-1)
  })
  const [pages, setPages] = createSignal(() => {
    query()
    size()
    opts.filter
    opts.editKey
    pathKey()
    target()
    return 1
  })
  const visible = createMemo(
    () =>
      new Map(
        entries()
          .slice(0, pages() * size())
          .map((item) => [item.key, item]),
      ),
  )
  const [open, setOpen] = createSignal(() => {
    const path = props.node.address
    return (
      expansion.get(JSON.stringify(props.node.path)) ??
      (!opts.collapsePaths?.includes(path) &&
        (props.node.path.length <= (opts.defaultExpansionDepth ?? 1) ||
          Boolean(
            opts.expandPaths?.some(
              (p) =>
                !path ||
                p === path ||
                p.startsWith(path + '.') ||
                p.startsWith(path + '['),
            ),
          )))
    )
  })
  const [searchOpen, setSearchOpen] = createSignal(() => Boolean(query()))
  const expanded = () => (query() ? searchOpen() : open())
  const toggle = () => {
    const next = !expanded()
    if (query()) {
      setSearchOpen(next)
      return
    }
    expansion.set(JSON.stringify(props.node.path), next)
    setOpen(next)
  }
  const nonempty = () =>
    Boolean(data()?.failed || data()?.count || data()?.more)
  const value = () => props.node.value
  const syntax = () =>
    typeof value() === 'number' || typeof value() === 'bigint'
      ? 'number'
      : typeof value() === 'string' || value() instanceof Date
        ? 'string'
        : 'keyword'
  const label = createMemo(() => opts.renderLabel?.(props.node))
  const custom = createMemo(() => opts.renderValue?.(props.node))
  return (
    <span
      data-tsd-surface={root() ? '' : undefined}
      class={tree().valueContainer(root())}
    >
      <span class={tree().expanderContainer}>
        <Show when={nonempty()}>
          <button
            type="button"
            role="button"
            data-tsd-control
            aria-expanded={expanded() ? 'true' : 'false'}
            aria-label={expanded() ? 'Collapse value' : 'Expand value'}
            class={tree().expander}
            onClick={toggle}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                toggle()
              }
            }}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 16 16"
              fill="none"
              style={{ transform: expanded() ? 'rotate(90deg)' : 'none' }}
            >
              <path
                d="M6 12L10 8L6 4"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </button>
        </Show>
        <Show when={!root() || props.node.label || label() !== undefined}>
          <span
            data-tsd-syntax="property"
            class={tree().valueKey}
            onClick={() => nonempty() && toggle()}
          >
            {label() === undefined
              ? highlight(
                  root() ? props.node.label : '"' + props.node.label + '"',
                  query(),
                )
              : label()}
            :{' '}
          </span>
          <Show when={nonempty()}>
            <span class={tree().info}>
              {data()?.count}
              {data()?.more ? '+' : ''} items{' '}
            </span>
          </Show>
        </Show>
        <Show
          when={data()}
          fallback={
            <span
              data-tsd-syntax={syntax()}
              class={
                syntax() === 'number'
                  ? tree().valueNumber
                  : syntax() === 'string'
                    ? tree().valueString
                    : value() == null
                      ? tree().valueNull
                      : tree().valueBoolean
              }
            >
              {custom() === undefined
                ? highlight(
                    entryText(props.node, opts.config?.dateFormat) ?? '',
                    query(),
                  )
                : custom()}
            </span>
          }
        >
          {custom()}
          <span data-tsd-syntax="punctuation" class={tree().valueBraces}>
            {data()?.list ? '[' : '{'}
          </span>
          <Show when={nonempty() && expanded()}>
            <span
              data-tsd-separator={root() ? undefined : ''}
              class={tree().expandedLine(!root())}
            >
              <For each={ready() ? [...visible().keys()] : []}>
                {(key) => (
                  <Row
                    reportInvalid={reportInvalid}
                    matches={props.matches}
                    expansion={expansion}
                    options={opts}
                    read={props.read}
                    node={visible().get(key)!}
                  />
                )}
              </For>
              <Show when={data()?.failed}>
                <span role="alert">Could not read iterable</span>
              </Show>
              <Show when={visible().size < entries().length || data()?.more}>
                <button
                  type="button"
                  data-tsd-control
                  data-tsd-tree-action
                  onClick={() => {
                    if (visible().size === entries().length) data()?.more?.()
                    setPages((p) => p + 1)
                  }}
                >
                  Show more
                </button>
              </Show>
            </span>
          </Show>
          <Show when={nonempty() && !expanded()}>
            <span data-tsd-syntax="comment" class={tree().valueCollapsed}>
              ...
            </span>
          </Show>
          <span data-tsd-syntax="punctuation" class={tree().valueBraces}>
            {data()?.list ? ']' : '}'}
          </span>
        </Show>
        <span class={tree().actions}>
          <Show when={opts.copyable}>
            <CopyButton value={value()} />
          </Show>
          <Show when={props.node.safe}>
            <Actions
              node={props.node}
              options={opts}
              collection={Boolean(data()?.editable)}
              invalidBulk={invalidBulk()}
            />
          </Show>
        </span>
      </span>
      <Show when={props.resume}>
        <button
          type="button"
          data-tsd-control
          data-tsd-tree-action
          onClick={() => props.resume?.()}
        >
          Continue search
        </button>
      </Show>
    </span>
  )
}

/**
 * Checks whether JSON text contains an integer that JavaScript would round, or a number that is too
 * large. `JSON.parse` has to accept the text first, because the syntax is not checked. Strings are
 * skipped, and each number is read in full.
 * @param input - The JSON text.
 * @returns `true` if parsing would change a number that way.
 */
function hasRoundedInteger(input: string) {
  const tokens = /"(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g
  for (const [token] of input.matchAll(tokens)) {
    if (token.startsWith('"')) continue
    const value = Number(token)
    if (!Number.isFinite(value)) return true
    if (!Number.isInteger(value)) continue

    const negative = token.startsWith('-')
    const [mantissa, exponent = '0'] = token
      .slice(negative ? 1 : 0)
      .split(/[eE]/)
    const [whole, fraction = ''] = mantissa!.split('.')
    const digits = (whole + fraction).replace(/^0+/, '')
    if (!digits) continue
    const length = digits.length + Number(exponent) - fraction.length
    if (
      length < digits.length &&
      /[1-9]/.test(digits.slice(Math.max(0, length)))
    )
      continue
    // Compare lengths before padding so even a huge exponent cannot grow the string.
    const exact = BigInt(Math.abs(value)).toString()
    if (
      length !== exact.length ||
      digits.slice(0, length).padEnd(length, '0') !== exact
    )
      return true
  }
  return false
}

/**
 * Renders the buttons that change a value, and the editor while it is open.
 * @param props - The props accepted by `Actions`.
 * @returns The buttons and the editor.
 */
function Actions(props: {
  /**
   * The entry that the actions apply to.
   */
  node: Entry
  /**
   * The props of the tree.
   */
  options: Options & { value: unknown }
  /**
   * Whether the value is an array or a plain object, which can be cleared and bulk edited.
   */
  collection: boolean
  /**
   * Whether something in the value is known not to fit into JSON, which hides the "Bulk edit"
   * button.
   */
  invalidBulk: boolean
}) {
  // The same props object for the whole tree.
  const opts = untrack(() => props.options)
  const allowed = (action: Action) => opts.canEdit?.(props.node, action) ?? true
  const target = createMemo(() => props.node.value)
  const ancestors = createMemo(() => props.node.ancestors)
  const pathKey = createMemo(() => JSON.stringify(props.node.path))
  const editable = () =>
    target() === null ||
    ['string', 'boolean', 'number'].includes(typeof target())
  const initial = createMemo(() =>
    opts.onEdit && editable() ? editText(target()) : undefined,
  )
  type Draft = {
    node: Entry
    bulk: boolean
    button: HTMLButtonElement
    initial: string
  }
  const [draft, setDraft] = createSignal<Draft | undefined>(() => {
    opts.editKey
    target()
    pathKey()
    return undefined
  })
  const editCallback = createMemo(() => {
    const callback = opts.onEdit
    return callback && editable() && initial() !== undefined && allowed('edit')
      ? callback
      : undefined
  })
  const bulkCallback = createMemo(() => {
    const callback = opts.onBulkEdit
    return callback && props.collection && !props.invalidBulk && allowed('bulk')
      ? callback
      : undefined
  })
  const bulkText = createMemo(() =>
    draft()?.bulk ? editText(target()) : undefined,
  )
  // Solid can batch a host's Cancel or Edit click until Save returns.
  let revision = 0
  let disposed = false
  onCleanup(() => {
    disposed = true
  })
  const [invalid, setInvalid] = createSignal(false)
  /**
   * Opens the editor with the current value. Nothing happens if JSON cannot hold it exactly.
   * @param button - The clicked button, which gets the focus back when the editor closes.
   * @param bulk - Whether a whole object or array is edited.
   */
  function begin(button: HTMLButtonElement, bulk: boolean) {
    const text = editText(target())
    if (text === undefined) return
    revision++
    setInvalid(false)
    setDraft({ node: props.node, button, bulk, initial: text })
  }
  /**
   * Closes the editor without saving and moves the focus back to the button that opened it.
   */
  function closeDraft() {
    const button = draft()?.button
    revision++
    setDraft(undefined)
    if (button?.isConnected) button.focus()
  }
  /**
   * Checks whether a draft still edits the value that it was opened for: the same path, parents and
   * content.
   * @param draft - The draft to check.
   * @param active - Returns whether the draft is still open. It is asked again after each read,
   * because reading can run code of the page.
   * @returns `true` if the draft can be saved.
   */
  function isCurrent(
    { node, initial: initialText }: Draft,
    active: () => boolean,
  ) {
    const root = opts.value
    let value = root
    if (!active()) return false
    if (node.path.length && value !== node.ancestors[0]) return false
    for (const [index, key] of node.path.entries()) {
      if (typeof value !== 'object' || value === null) return false
      const property = treeProperty(value, key)
      if (!active() || !property) return false
      value = property.value
      // A different parent can have the same field value.
      if (index + 1 < node.path.length && value !== node.ancestors[index + 1])
        return false
    }
    return (
      Object.is(value, node.value) &&
      editText(value) === initialText &&
      Object.is(root, opts.value) &&
      active()
    )
  }
  let submitting = false
  /**
   * Saves the draft, unless a save is already running.
   * @param input - The text in the editor.
   */
  function submit(input: string) {
    const current = draft()
    if (!current || submitting) return
    submitting = true
    try {
      save(current, input)
    } finally {
      submitting = false
    }
  }
  /**
   * Checks the text and passes the new value to the edit callback. An error is shown for invalid
   * values, and the editor closes if the value in the tree changed meanwhile.
   * @param current - The draft to save.
   * @param input - The text in the editor.
   */
  function save(current: Draft, input: string) {
    const { button } = current
    const { ownerDocument } = button
    const row = field?.parentElement
    const version = revision
    const active = () =>
      !disposed && revision === version && draft() === current
    flush()
    if (!active()) return
    const valid = isCurrent(current, active)
    // Reading the target can revoke permission or replace the draft.
    flush()
    if (!active()) return
    if (!valid) {
      closeDraft()
      return
    }
    let next: unknown
    try {
      next = JSON.parse(input)
    } catch {
      setInvalid(true)
      return
    }
    if (
      hasRoundedInteger(input) ||
      editText(next) === undefined ||
      (!current.bulk && next !== null && typeof next === 'object')
    ) {
      setInvalid(true)
      return
    }
    const path = [...current.node.path]
    const permittedCallback = current.bulk ? bulkCallback : editCallback
    const initialCallback = permittedCallback()
    const permitted = allowed(current.bulk ? 'bulk' : 'edit')
    flush()
    if (permitted && active()) {
      const callback = current.bulk ? opts.onBulkEdit : opts.onEdit
      flush()
      if (!active()) return
      try {
        if (!isCurrent(current, active)) return
        // A host effect can change a plain object after the first proxy read.
        flush()
        if (!active() || !isCurrent(current, active)) return
        // The last read can also queue updates. Use only cached state after it.
        flush()
        if (!active() || !callback) return
        // A getter may bind a fresh function on each read. Compare the memo
        // across updates and dispatch the function from the live lookup.
        if (!initialCallback || initialCallback !== permittedCallback()) return
        if (
          ancestors().some((parent, i) => parent !== current.node.ancestors[i])
        )
          return
        if (current.bulk && bulkText() !== current.initial) return
        callback(path, next)
      } finally {
        if (active()) {
          // Close before host effects run, even if an effect throws.
          const closed = ++revision
          setDraft(undefined)
          flush()
          if (
            !disposed &&
            revision === closed &&
            !draft() &&
            row &&
            button.parentElement === row &&
            button.isConnected &&
            button.ownerDocument === ownerDocument &&
            ownerDocument.activeElement === ownerDocument.body
          ) {
            button.focus()
          }
        }
      }
    }
  }
  let field: HTMLTextAreaElement | undefined
  return (
    <>
      <Show when={editCallback()}>
        <button
          data-tsd-control
          data-tsd-tree-action
          type="button"
          onClick={(e) => begin(e.currentTarget, false)}
        >
          Edit
        </button>
      </Show>
      <Show
        when={opts.onDelete && props.node.path.length > 0 && allowed('delete')}
      >
        <button
          data-tsd-control
          data-tsd-tree-action
          type="button"
          onClick={() => opts.onDelete?.(props.node.path)}
        >
          Delete
        </button>
      </Show>
      <Show when={opts.onClear && props.collection && allowed('clear')}>
        <button
          data-tsd-control
          data-tsd-tree-action
          type="button"
          onClick={() => opts.onClear?.(props.node.path)}
        >
          Clear
        </button>
      </Show>
      <Show when={bulkCallback()}>
        <button
          data-tsd-control
          data-tsd-tree-action
          type="button"
          onClick={(e) => begin(e.currentTarget, true)}
        >
          Bulk edit
        </button>
      </Show>
      <Show when={draft()}>
        <textarea
          data-tsd-control
          data-tsd-tree-action
          ref={field}
          aria-label="JSON value"
          aria-invalid={invalid() ? 'true' : 'false'}
          value={draft()?.initial}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault()
              closeDraft()
            }
          }}
        />
        <button
          data-tsd-control
          data-tsd-tree-action
          type="button"
          onClick={() => submit(field?.value ?? '')}
        >
          Save
        </button>
        <button
          data-tsd-control
          data-tsd-tree-action
          type="button"
          onClick={() => closeDraft()}
        >
          Cancel
        </button>
        <Show when={invalid()}>
          <span role="alert">Invalid JSON value</span>
        </Show>
      </Show>
    </>
  )
}
