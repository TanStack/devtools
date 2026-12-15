import { Match, Switch, createSignal, onCleanup } from 'solid-js'
import { createStyles } from '../styles/use-styles'
import { hasCustomIterator, treeProperty } from '../utils/tree-entries'
import { CopiedCopier, Copier, ErrorCopier } from './icons'
import { createTheme } from './theme'

// Copy data without invoking user-defined toJSON methods.
function serializeTree(value: unknown) {
  const ancestors = new Set<object>()
  function snapshot(item: unknown): unknown {
    if (typeof item === 'function') {
      if (hasCustomIterator(item))
        throw new TypeError('Cannot copy an iterable')
      return Function.prototype.toString.call(item)
    }
    if (typeof item === 'bigint') return String(item) + 'n'
    if (!item || typeof item !== 'object') return item
    if (item instanceof Date)
      return Number.isNaN(Date.prototype.getTime.call(item))
        ? null
        : Date.prototype.toISOString.call(item)
    if (ancestors.has(item)) throw new TypeError('Circular value')
    ancestors.add(item)
    let result: unknown
    if (Array.isArray(item))
      result = Array.from({ length: item.length }, (_, i) =>
        snapshot(treeProperty(item, i)?.value),
      )
    else if (item instanceof Map)
      result = Array.from(Map.prototype.entries.call(item)).map(([key, v]) => [
        snapshot(key),
        snapshot(v),
      ])
    else if (item instanceof Set)
      result = Array.from(Set.prototype.values.call(item)).map(snapshot)
    else if (hasCustomIterator(item))
      throw new TypeError('Cannot copy an iterable')
    else
      result = Object.fromEntries(
        Object.keys(item).map((key) => [
          key,
          snapshot(treeProperty(item, key)?.value),
        ]),
      )
    ancestors.delete(item)
    return result
  }
  const text = JSON.stringify(snapshot(value), null, 2)
  if (!text) throw new TypeError('Cannot copy this value')
  return text
}

export function CopyButton(props: {
  value: unknown
  label?: string
  serialize?: (value: unknown) => string
}) {
  const styles = createStyles()
  const { theme } = createTheme()
  const [state, setState] = createSignal<
    'NoCopy' | 'SuccessCopy' | 'ErrorCopy'
  >('NoCopy')
  let timer: ReturnType<typeof setTimeout> | undefined
  let request = 0
  onCleanup(() => {
    request++
    clearTimeout(timer)
  })
  async function copy(button: HTMLButtonElement) {
    const id = ++request
    clearTimeout(timer)
    setState('NoCopy')
    let success = false
    try {
      const win = button.ownerDocument.defaultView
      if (win?.navigator.clipboard) {
        await win.navigator.clipboard.writeText(
          (props.serialize ?? serializeTree)(props.value),
        )
        success = true
      }
    } catch {
      /* Clipboard access or serialization failed. */
    }
    if (id !== request) return
    setState(success ? 'SuccessCopy' : 'ErrorCopy')
    timer = setTimeout(() => setState('NoCopy'), 1500)
  }
  const label = () => props.label ?? 'Copy object to clipboard'
  const feedback = () =>
    state() === 'SuccessCopy'
      ? 'Object copied to clipboard'
      : state() === 'ErrorCopy'
        ? 'Error copying object to clipboard'
        : ''
  return (
    <>
      <button
        type="button"
        data-tsd-control
        data-copy-state={state()}
        class={styles().tree.actionButton}
        title={label()}
        aria-label={feedback() || label()}
        onClick={(e) => void copy(e.currentTarget)}
      >
        <Switch fallback={<Copier />}>
          <Match when={state() === 'SuccessCopy'}>
            <span class={styles().tree.actionSuccess}>
              <CopiedCopier theme={theme()} />
            </span>
          </Match>
          <Match when={state() === 'ErrorCopy'}>
            <span class={styles().tree.actionError}>
              <ErrorCopier />
            </span>
          </Match>
        </Switch>
      </button>
      <span role="status">{feedback()}</span>
    </>
  )
}
