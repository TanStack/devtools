import { Match, Switch, createSignal, onCleanup } from 'solid-js'
import { createStyles } from '../styles/use-styles'
import { hasCustomIterator, treeProperty } from '../utils/tree-entries'
import { CopiedCopier, Copier, ErrorCopier } from './icons'
import { createTheme } from './theme'

/**
 * Returns the text that is copied for a value: JSON indented by two spaces. Maps become arrays of
 * entries, sets become arrays, dates become ISO strings, functions become their source, and bigints
 * become text ending in `n`. Getters and `toJSON` methods are not run.
 * @param value - The value to copy.
 * @returns The JSON text.
 * @throws {TypeError} If the value is circular, contains a custom iterable, or has no JSON form,
 * such as `undefined`.
 */
function serializeTree(value: unknown) {
  const ancestors = new Set<object>()
  /**
   * Copies a value into plain data that `JSON.stringify` can write.
   * @param item - The value to copy.
   * @returns The plain data.
   * @throws {TypeError} If the value is circular or a custom iterable.
   */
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

/**
 * Renders an icon button that copies a value to the clipboard. For 1.5 seconds afterwards, the icon
 * and a text next to it show whether copying worked.
 * @param props - The props accepted by `CopyButton`.
 * @returns The button and its status text.
 * @example
 * ```tsx
 * import { CopyButton } from '@tanstack/devtools-ui'
 *
 * <CopyButton value={{ id: 1 }} label="Copy query" />
 * ```
 */
export function CopyButton(props: {
  /**
   * The value to copy. It is read when the button is clicked.
   */
  value: unknown
  /**
   * The tooltip and accessible name of the button.
   * @defaultValue 'Copy object to clipboard'
   */
  label?: string
  /**
   * Turns the value into the copied text, instead of the default indented JSON. If it throws, the
   * button shows the error state.
   */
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
  /**
   * Copies the value and shows the result for 1.5 seconds. The result is not shown if there was
   * another click or a cleanup meanwhile.
   * @param button - The clicked button, whose window provides the clipboard.
   */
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
