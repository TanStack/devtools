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

type SearchRows = WeakMap<
  Entry,
  () => { rows: Array<Entry>; data: TreeEntries }
>

type Action = 'edit' | 'delete' | 'clear' | 'bulk'
type Options = {
  copyable?: boolean
  defaultExpansionDepth?: number
  collapsePaths?: Array<string>
  expandPaths?: Array<string>
  config?: { dateFormat?: string }
  label?: string
  renderLabel?: (node: TreeNode) => JSX.Element
  renderValue?: (node: TreeNode) => JSX.Element
  pageSize?: number
  filter?: (node: TreeNode) => boolean
  search?: string
  editKey?: string | number
  canEdit?: (node: TreeNode, action: Action) => boolean
  onEdit?: (path: TreePath, next: unknown) => void
  onDelete?: (path: TreePath) => void
  onClear?: (path: TreePath) => void
  onBulkEdit?: (path: TreePath, next: unknown) => void
}
export function JsonTree<TData, TName extends CollapsiblePaths<TData>>(
  props: Omit<Options, 'collapsePaths' | 'expandPaths'> & {
    value: TData
    collapsePaths?: Array<TName>
    expandPaths?: Array<TName>
  },
) {
  const read = createReader()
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
    const updatePause = read.trackSearch()
    const format = props.config?.dateFormat
    const matches: SearchRows = new WeakMap()
    const changed = new Set<() => void>()
    const misses = new WeakSet<object>()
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
        // `Row` calls this in its `result` memo
        // oxlint-disable-next-line solid/reactivity
        matches.set(node, () => ({
          rows: entries(),
          data: {
            ...data,
            more: !result.remaining && data.more ? showMore : undefined,
          },
        }))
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

function pageSize(opts: Options) {
  return opts.pageSize && opts.pageSize >= 1
    ? Math.floor(opts.pageSize)
    : Infinity
}
function entryText(node: Entry, format?: string) {
  return node.ancestors.some((a) => a === node.value)
    ? '[Circular]'
    : scalar(node.value, format)
}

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

function Row(props: {
  reportInvalid?: (delta: number) => void
  resume?: () => void
  matches?: SearchRows
  expansion: Map<string, boolean>
  node: Entry
  options: Options & { value: unknown }
  read: ReturnType<typeof createReader>
}) {
  // Break long paths into separate Solid updates before the call stack fills.
  // A mounted row keeps its path, so its depth never changes.
  // oxlint-disable-next-line solid/reactivity
  const depth = props.node.path.length
  const [ready, setReady] = createSignal(depth === 0 || depth % 24 !== 0)
  // Only the first value matters here.
  // oxlint-disable-next-line solid/reactivity
  if (!ready()) {
    let disposed = false
    onCleanup(() => {
      disposed = true
    })
    queueMicrotask(() => {
      if (!disposed) setReady(true)
    })
  }
  // The same map and props object for the whole tree.
  // oxlint-disable-next-line solid/reactivity
  const expansion = props.expansion
  // oxlint-disable-next-line solid/reactivity
  const opts = props.options
  const styles = createStyles()
  const tree = () => styles().tree
  const root = () => !props.node.path.length
  const size = createMemo(() => pageSize(opts))
  const result = createMemo(() => props.matches?.get(props.node)?.())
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

// JSON.parse has checked the syntax. Skip strings and read each number in full.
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

function Actions(props: {
  node: Entry
  options: Options & { value: unknown }
  collection: boolean
  invalidBulk: boolean
}) {
  // The same props object for the whole tree.
  // oxlint-disable-next-line solid/reactivity
  const opts = props.options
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
  function begin(button: HTMLButtonElement, bulk: boolean) {
    const text = editText(target())
    if (text === undefined) return
    revision++
    setInvalid(false)
    setDraft({ node: props.node, button, bulk, initial: text })
  }
  function closeDraft() {
    const button = draft()?.button
    revision++
    setDraft(undefined)
    if (button?.isConnected) button.focus()
  }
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
