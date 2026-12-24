import { For, createEffect, createMemo } from 'solid-js'
import { css } from '../styles/use-styles'
import { Button } from './button'
import { Input } from './input'
import { Select } from './select'
import type { JSX } from '@solidjs/web'

const group = () => css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  min-width: 0;
  max-width: 100%;
`

/**
 * Renders a row of controls that wraps when the panel is narrow.
 * @param props - The props accepted by `PanelToolbar`.
 * @returns The row.
 * @example
 * ```tsx
 * import { PanelAction, PanelFilter, PanelToolbar } from '@tanstack/devtools-ui'
 * import { createSignal } from 'solid-js'
 *
 * function FilterToolbar() {
 *   const [filter, setFilter] = createSignal('')
 *
 *   return (
 *     <PanelToolbar
 *       actions={
 *         <PanelAction label="Reset filter" onClick={() => setFilter('')}>
 *           Reset
 *         </PanelAction>
 *       }
 *     >
 *       <PanelFilter label="Filter" value={filter()} onChange={setFilter} />
 *     </PanelToolbar>
 *   )
 * }
 * ```
 */
export function PanelToolbar(props: {
  /**
   * The controls at the start of the row.
   */
  children?: JSX.Element
  /**
   * The controls placed after the children.
   */
  actions?: JSX.Element
}) {
  return (
    <div class={group()}>
      {props.children}
      {props.actions}
    </div>
  )
}

/**
 * Renders a compact text field for filtering a list, with an optional button that clears it. It
 * does not filter anything itself.
 * @param props - The props accepted by `PanelFilter`.
 * @returns The field and its button.
 */
export function PanelFilter(props: {
  /**
   * The label of the field. The clear button is named after it.
   */
  label: string
  /**
   * The text in the field.
   */
  value: string
  /**
   * Called with the new text on every edit.
   */
  onChange: (value: string) => void
  /**
   * The hint shown while the field is empty.
   */
  placeholder?: string
  /**
   * Adds a "Clear" button and is called when it is clicked. `onChange` is not called then, so reset
   * `value` here.
   */
  onClear?: () => void
}) {
  return (
    <div class={group()}>
      <Input
        compact
        label={props.label}
        value={props.value}
        placeholder={props.placeholder}
        onChange={props.onChange}
      />
      {props.onClear && (
        <PanelAction label={`Clear ${props.label}`} onClick={props.onClear}>
          Clear
        </PanelAction>
      )}
    </div>
  )
}

/**
 * The props shared by `PanelSort` and `PanelTabs`.
 */
interface Choice<T extends string | number> {
  /**
   * The label of the select, or the accessible name of the tab list.
   */
  label: string
  /**
   * The value of the option that is shown as selected.
   */
  value: NoInfer<T>
  /**
   * Called with the value of the option that the user picks.
   */
  onChange: (value: NoInfer<T>) => void
}
/**
 * An option of `PanelSort` or `PanelTabs`.
 */
interface Option<T> {
  /**
   * The value passed to `onChange`. It has to be unique among the options.
   */
  value: T
  /**
   * The text shown for the option.
   */
  label: string
}

/**
 * Renders a compact select for the field that a list is sorted by. It does not sort anything
 * itself.
 * @param props - The props accepted by `PanelSort`.
 * @returns The select.
 * @example
 * ```tsx
 * import { PanelSort } from '@tanstack/devtools-ui'
 * import { createSignal } from 'solid-js'
 *
 * function SortControls() {
 *   const [sort, setSort] = createSignal<'name' | 'time'>('name')
 *
 *   return (
 *     <PanelSort
 *       label="Sort by"
 *       value={sort()}
 *       options={[
 *         { value: 'name', label: 'Name' },
 *         { value: 'time', label: 'Time' },
 *       ]}
 *       onChange={setSort}
 *     />
 *   )
 * }
 * ```
 */
export function PanelSort<
  T extends string | number,
  const TOptions extends Array<Option<T>> = Array<Option<T>>,
>(
  props: Choice<TOptions[number]['value']> & {
    /**
     * The fields to choose from, in the order they are listed.
     */
    options: TOptions
  },
) {
  return <Select<TOptions[number]['value']> {...props} compact />
}

type Direction = 'asc' | 'desc'
/**
 * Renders a button that switches between ascending and descending order.
 * @param props - The props accepted by `SortDirectionButton`.
 * @returns The arrow button.
 */
export function SortDirectionButton(props: {
  /**
   * The accessible name of the button, which only shows an arrow.
   */
  label: string
  /**
   * The current direction: `asc` shows an arrow up, `desc` an arrow down.
   */
  direction: Direction
  /**
   * Called with the other direction when the button is clicked.
   */
  onChange: (next: Direction) => void
}) {
  return (
    <PanelAction
      label={props.label}
      onClick={() => props.onChange(props.direction === 'asc' ? 'desc' : 'asc')}
    >
      {props.direction === 'asc' ? '↑' : '↓'}
    </PanelAction>
  )
}

/**
 * An option of `PanelTabs`.
 */
type Tab<T> = Option<T> & {
  /**
   * The ID of the element that shows the content of the tab.
   */
  panelId: string
  /**
   * Set this to `true` to dim the tab and skip it when moving with the keyboard.
   * @defaultValue false
   */
  disabled?: boolean
}

/**
 * Renders a row of tabs. The arrow keys, Home and End move to another enabled tab and select it.
 *
 * Only the tabs are rendered. Render the panel of the selected tab yourself, with the ID given as
 * `panelId`.
 * @param props - The props accepted by `PanelTabs`.
 * @returns The container of the tab buttons.
 * @example
 * ```tsx
 * import { PanelTabs } from '@tanstack/devtools-ui'
 * import { createSignal } from 'solid-js'
 *
 * function DetailTabs() {
 *   const [tab, setTab] = createSignal<'data' | 'events'>('data')
 *
 *   return (
 *     <PanelTabs
 *       label="Query details"
 *       value={tab()}
 *       options={[
 *         { value: 'data', label: 'Data', panelId: 'data-panel' },
 *         { value: 'events', label: 'Events', panelId: 'events-panel' },
 *       ]}
 *       onChange={setTab}
 *     />
 *   )
 * }
 * ```
 */
export function PanelTabs<
  T extends string | number,
  const TOptions extends Array<Tab<T>> = Array<Tab<T>>,
>(
  props: Choice<TOptions[number]['value']> & {
    /**
     * The tabs, from left to right.
     */
    options: TOptions
  },
) {
  let list: HTMLDivElement | undefined
  const tabs = createMemo(() => {
    const options = props.options
    // Track disabled changes before the browser moves focus, even for a stable array.
    for (const option of options) void option.disabled
    return {
      options,
      focused: list?.querySelector<HTMLButtonElement>('button:focus'),
    }
  })
  createEffect(tabs, ({ focused }) => {
    if (!list || !focused) return
    const { activeElement, body } = list.ownerDocument
    if (activeElement !== body && activeElement !== focused) return
    const target =
      list.contains(focused) && !focused.disabled
        ? focused
        : list.querySelector<HTMLButtonElement>('button[tabindex="0"]')
    target?.focus()
  })
  const stop = () =>
    props.options.find((o) => !o.disabled && o.value === props.value) ??
    props.options.find((o) => !o.disabled)
  /**
   * Moves focus to another enabled tab and clicks it. Going past either end continues at the other
   * one.
   * @param event - The key press on the focused tab.
   */
  function move(event: KeyboardEvent & { currentTarget: HTMLButtonElement }) {
    const enabledTabs = Array.from(
      event.currentTarget.parentElement!.querySelectorAll<HTMLButtonElement>(
        'button:enabled',
      ),
    )
    const index = enabledTabs.indexOf(event.currentTarget)
    let next: number
    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        next = (index + 1) % enabledTabs.length
        break
      case 'ArrowLeft':
      case 'ArrowUp':
        next = (index + enabledTabs.length - 1) % enabledTabs.length
        break
      case 'Home':
        next = 0
        break
      case 'End':
        next = enabledTabs.length - 1
        break
      default:
        return
    }
    event.preventDefault()
    const tab = enabledTabs[next]
    if (tab && tab !== event.currentTarget) {
      tab.focus()
      tab.click()
    }
  }
  return (
    <div ref={list} role="tablist" aria-label={props.label} class={group()}>
      <For each={tabs().options} keyed={(item) => item.value}>
        {(option) => (
          <Button
            type="button"
            compact
            variant="secondary"
            ghost={option().value !== props.value}
            role="tab"
            aria-controls={option().panelId}
            aria-selected={option().value === props.value ? 'true' : 'false'}
            data-tsd-selected={
              option().value === props.value ? 'true' : undefined
            }
            disabled={option().disabled}
            tabindex={stop()?.value === option().value ? 0 : -1}
            onKeyDown={move}
            onClick={() => props.onChange(option().value)}
          >
            {option().label}
          </Button>
        )}
      </For>
    </div>
  )
}

/**
 * Renders a compact outlined button for an action in a toolbar or row.
 * @param props - The props accepted by `PanelAction`.
 * @returns The button.
 */
export function PanelAction(props: {
  /**
   * The accessible name of the button. It replaces the visible content for screen readers.
   */
  label: string
  /**
   * The visible content of the button.
   */
  children: JSX.Element
  /**
   * Called without arguments when the button is clicked.
   */
  onClick: () => void
  /**
   * Set this to `true` to dim the button and ignore clicks.
   * @defaultValue false
   */
  disabled?: boolean
}) {
  return (
    <Button
      type="button"
      compact
      variant="secondary"
      outline
      aria-label={props.label}
      disabled={props.disabled}
      onClick={() => props.onClick()}
    >
      {props.children}
    </Button>
  )
}

/**
 * Renders related controls in a row that wraps, and announces them as one group to screen readers.
 * @param props - The props accepted by `PanelActions`.
 * @returns The group.
 */
export function PanelActions(props: {
  /**
   * The accessible name of the group.
   */
  label: string
  /**
   * The controls in the group.
   */
  children: JSX.Element
}) {
  return (
    <div role="group" aria-label={props.label} class={group()}>
      {props.children}
    </div>
  )
}
