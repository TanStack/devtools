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

export function PanelToolbar(props: {
  children?: JSX.Element
  actions?: JSX.Element
}) {
  return (
    <div class={group()}>
      {props.children}
      {props.actions}
    </div>
  )
}

export function PanelFilter(props: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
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

interface Choice<T extends string | number> {
  label: string
  value: NoInfer<T>
  onChange: (value: NoInfer<T>) => void
}
interface Option<T> {
  value: T
  label: string
}

export function PanelSort<
  T extends string | number,
  const TOptions extends Array<Option<T>> = Array<Option<T>>,
>(props: Choice<TOptions[number]['value']> & { options: TOptions }) {
  return <Select<TOptions[number]['value']> {...props} compact />
}

type Direction = 'asc' | 'desc'
export function SortDirectionButton(props: {
  label: string
  direction: Direction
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

type Tab<T> = Option<T> & { panelId: string; disabled?: boolean }

export function PanelTabs<
  T extends string | number,
  const TOptions extends Array<Tab<T>> = Array<Tab<T>>,
>(props: Choice<TOptions[number]['value']> & { options: TOptions }) {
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

export function PanelAction(props: {
  label: string
  children: JSX.Element
  onClick: () => void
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

export function PanelActions(props: { label: string; children: JSX.Element }) {
  return (
    <div role="group" aria-label={props.label} class={group()}>
      {props.children}
    </div>
  )
}
