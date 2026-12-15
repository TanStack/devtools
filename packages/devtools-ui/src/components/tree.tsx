import { For, Show, createMemo, createSignal } from 'solid-js'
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
import type { Entry, TreeNode, TreePath } from '../utils/tree-entries'

export type { TreeNode, TreePath }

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
  return (
    <Row
      expansion={expansion}
      options={props}
      read={read}
      node={{
        value: props.value,
        path: [],
        ancestors: [],
        address: '',
        label: props.label ?? '',
        safe: true,
      }}
    />
  )
}

function highlight(text: string, query: string) {
  if (!query) return text
  const parts: Array<JSX.Element> = []
  const pattern = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi')
  let start = 0
  for (const match of text.matchAll(pattern)) {
    parts.push(text.slice(start, match.index), <mark>{match[0]}</mark>)
    start = match.index + match[0].length
  }
  return [...parts, text.slice(start)]
}

function Row(props: {
  expansion: Map<string, boolean>
  node: Entry
  options: Options & { value: unknown }
  read: ReturnType<typeof createReader>
}) {
  const expansion = props.expansion
  const opts = props.options
  const styles = createStyles()
  const tree = () => styles().tree
  const root = () => !props.node.path.length
  const size = () =>
    opts.pageSize && opts.pageSize >= 1 ? Math.floor(opts.pageSize) : Infinity
  const data = createMemo(() => props.read(props.node, size()))
  const query = () => opts.search ?? ''
  const text = (node: Entry) =>
    node.ancestors.some((a) => a === node.value)
      ? '[Circular]'
      : scalar(node.value, opts.config?.dateFormat)
  function matches(node: Entry): boolean {
    const term = query().toLowerCase()
    if (
      (!opts.filter || opts.filter(node)) &&
      (!term ||
        node.label.toLowerCase().includes(term) ||
        text(node)?.toLowerCase().includes(term))
    )
      return true
    const children = props.read(node, size())
    return Boolean(
      children?.failed || children?.more || children?.entries.some(matches),
    )
  }
  const entries = createMemo(() => data()?.entries.filter(matches) ?? [])
  const target = createMemo(() => props.node.value)
  const pathKey = createMemo(() => JSON.stringify(props.node.path))
  const [pages, setPages] = createSignal(() => {
    query()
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
    Boolean(data()?.failed || data()?.entries.length || data()?.more)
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
              {data()?.entries.length}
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
                ? highlight(text(props.node) ?? '', query())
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
              <For each={[...visible().keys()]}>
                {(key) => (
                  <Row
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
            />
          </Show>
        </span>
      </span>
    </span>
  )
}

function Actions(props: {
  node: Entry
  options: Options & { value: unknown }
  collection: boolean
}) {
  const opts = props.options
  const allowed = (action: Action) => opts.canEdit?.(props.node, action) ?? true
  const target = createMemo(() => props.node.value)
  const pathKey = createMemo(() => JSON.stringify(props.node.path))
  const editable = () =>
    target() === null ||
    ['string', 'boolean', 'number'].includes(typeof target())
  const initial = createMemo(() =>
    (opts.onBulkEdit && props.collection) || (opts.onEdit && editable())
      ? editText(target())
      : undefined,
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
    initial()
    return undefined
  })
  const [invalid, setInvalid] = createSignal(false)
  function begin(button: HTMLButtonElement, bulk: boolean) {
    const text = editText(target())
    if (text === undefined) return
    setInvalid(false)
    setDraft({ node: props.node, button, bulk, initial: text })
  }
  function cancel() {
    draft()?.button.focus()
    setDraft(undefined)
  }
  function isCurrent({ node, initial }: Draft) {
    let value = opts.value
    for (const [index, key] of node.path.entries()) {
      if (typeof value !== 'object' || value === null) return false
      const property = treeProperty(value, key)
      if (!property) return false
      value = property.value
      // A different array item can have the same field value.
      if (
        typeof key === 'number' &&
        index + 1 < node.path.length &&
        value !== node.ancestors[index + 1]
      )
        return false
    }
    return Object.is(value, node.value) && editText(value) === initial
  }
  function submit(input: string) {
    const current = draft()
    if (!current) return
    if (!isCurrent(current)) {
      cancel()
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
      editText(next) === undefined ||
      (!current.bulk && next !== null && typeof next === 'object')
    ) {
      setInvalid(true)
      return
    }
    if (allowed(current.bulk ? 'bulk' : 'edit')) {
      const callback = current.bulk ? opts.onBulkEdit : opts.onEdit
      cancel()
      callback?.(props.node.path, next)
    }
  }
  let field: HTMLTextAreaElement | undefined
  return (
    <>
      <Show
        when={
          opts.onEdit &&
          editable() &&
          initial() !== undefined &&
          allowed('edit')
        }
      >
        <button
          data-tsd-control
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
          type="button"
          onClick={() => opts.onDelete?.(props.node.path)}
        >
          Delete
        </button>
      </Show>
      <Show when={opts.onClear && props.collection && allowed('clear')}>
        <button
          data-tsd-control
          type="button"
          onClick={() => opts.onClear?.(props.node.path)}
        >
          Clear
        </button>
      </Show>
      <Show
        when={
          opts.onBulkEdit &&
          props.collection &&
          initial() !== undefined &&
          allowed('bulk')
        }
      >
        <button
          data-tsd-control
          type="button"
          onClick={(e) => begin(e.currentTarget, true)}
        >
          Bulk edit
        </button>
      </Show>
      <Show when={draft()}>
        <textarea
          data-tsd-control
          ref={field}
          aria-label="JSON value"
          aria-invalid={invalid() ? 'true' : 'false'}
          value={draft()?.initial}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault()
              cancel()
            }
          }}
        />
        <button
          data-tsd-control
          type="button"
          onClick={() => submit(field?.value ?? '')}
        >
          Save
        </button>
        <button data-tsd-control type="button" onClick={cancel}>
          Cancel
        </button>
        <Show when={invalid()}>
          <span role="alert">Invalid JSON value</span>
        </Show>
      </Show>
    </>
  )
}
