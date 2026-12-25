import { render } from '@solidjs/web'
import { createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Checkbox } from '../src/components/checkbox'
import { HeaderLogo } from '../src/components/header'
import { Input } from '../src/components/input'
import {
  DetailRow,
  PanelDetails,
  PanelEmptyState,
} from '../src/components/panel-details'
import {
  PanelRow,
  PanelTiming,
  StatusCount,
  StatusIndicator,
} from '../src/components/panel-row'
import {
  PanelAction,
  PanelActions,
  PanelFilter,
  PanelSort,
  PanelTabs,
  PanelToolbar,
  SortDirectionButton,
} from '../src/components/panel-toolbar'
import { ThemeContextProvider } from '../src/components/theme'
import type { JSX } from '@solidjs/web'

describe('Panel controls', () => {
  const host = document.createElement('div')
  let dispose: () => void
  function mount(theme: 'light' | 'dark', content: () => JSX.Element) {
    document.body.append(host)
    dispose = render(
      () => (
        <ThemeContextProvider theme={theme}>{content()}</ThemeContextProvider>
      ),
      host,
    )
  }

  afterEach(() => {
    dispose()
    host.remove()
  })

  function button(label: string) {
    return host.querySelector<HTMLButtonElement>(
      `button[aria-label="${label}"]`,
    )!
  }

  it.each(['light', 'dark'] as const)(
    'updates compact controls in %s',
    (theme) => {
      const [filter, setFilter] = createSignal('start')
      const [sort, setSort] = createSignal<string | number>('1')
      const change = vi.fn<(value: string | number) => void>()
      const clear = vi.fn<() => void>()
      const direction = vi.fn<(value: string) => void>()
      const action = vi.fn<() => void>()
      mount(theme, () => (
        <PanelToolbar
          actions={
            <PanelActions label="Tools">
              <PanelAction label="Delete" disabled onClick={action}>
                X
              </PanelAction>
            </PanelActions>
          }
        >
          <PanelFilter
            label="Keys"
            value={filter()}
            onChange={change}
            onClear={clear}
          />
          <PanelSort<string | number>
            label="Order"
            options={[
              { value: 1, label: 'Number' },
              { value: '1', label: 'String' },
            ]}
            value={sort()}
            onChange={change}
          />
          <SortDirectionButton
            label="Reverse"
            direction="desc"
            onChange={direction}
          />
          <Checkbox
            compact
            label="Watch"
            description="Watch keys"
            checked={filter() === 'next'}
          />
        </PanelToolbar>
      ))
      const input = host.querySelector('input')!
      const select = host.querySelector('select')!
      expect(select.selectedIndex).toBe(1)
      expect(input).toHaveAccessibleName('Keys')
      expect(select).toHaveAccessibleName('Order')
      expect(host.querySelector('[compact]')).toBeNull()
      expect(
        host.querySelector('input[type=checkbox]'),
      ).toHaveAccessibleDescription('Watch keys')
      input.value = 'typed'
      input.dispatchEvent(new Event('input', { bubbles: true }))
      select.selectedIndex = 0
      select.dispatchEvent(new Event('change', { bubbles: true }))
      expect(change.mock.calls).toStrictEqual([['typed'], [1]])
      setFilter('next')
      setSort(1)
      flush()
      expect(input.value).toBe('next')
      expect(select.selectedIndex).toBe(0)
      expect(host.querySelector('input[type=checkbox]')).toHaveAttribute(
        'data-tsd-selected',
        'true',
      )
      setSort('1')
      flush()
      expect(select.selectedIndex).toBe(1)
      button('Clear Keys').click()
      button('Delete').click()
      button('Reverse').click()
      expect(action).not.toHaveBeenCalled()
      expect(clear).toHaveBeenCalledTimes(1)
      expect(direction.mock.calls).toStrictEqual([['asc']])
    },
  )

  it.each(['light', 'dark'] as const)(
    'keeps selected row controls readable in %s',
    (theme) => {
      mount(theme, () => (
        <PanelRow
          id={1}
          selected
          label="Root"
          onToggle={() => {}}
          actions={
            <PanelAction label="Visit" onClick={() => {}}>
              Go
            </PanelAction>
          }
        />
      ))
      const row = host.querySelector('[data-tsd-selected]')!
      const style = getComputedStyle(row)
      expect(style.color).not.toBe(style.backgroundColor)
      for (const control of [button('Expand Root'), button('Visit')]) {
        control.focus()
        expect(getComputedStyle(control).color).toBe(style.color)
      }
    },
  )

  it('keeps a controlled checkbox in sync when the caller rejects an edit', () => {
    const [checked, setChecked] = createSignal(false)
    const change = vi.fn<(next: boolean) => void>()
    mount('light', () => (
      <>
        <Checkbox compact checked={checked()} onChange={change} />
        <Checkbox />
      </>
    ))
    const [controlled, free] = host.querySelectorAll('input')
    controlled!.click()
    free!.click()
    flush()
    expect(controlled).not.toBeChecked()
    expect(controlled).not.toHaveAttribute('data-tsd-selected')
    expect(free).toBeChecked()
    expect(free).toHaveAttribute('data-tsd-selected', 'true')
    setChecked(true)
    flush()
    controlled!.click()
    flush()
    expect(controlled).toBeChecked()
    expect(controlled).toHaveAttribute('data-tsd-selected', 'true')
    expect(change.mock.calls).toStrictEqual([[true], [false]])
  })

  it('respects trimmed filters and keeps uncontrolled input editable', () => {
    const [value, setValue] = createSignal('')
    mount('light', () => (
      <>
        <PanelFilter
          label="Keys"
          value={value()}
          onChange={(next) => setValue(next.trim())}
          onClear={() => setValue('')}
        />
        <Input label="Free" />
      </>
    ))
    const [filter, free] = host.querySelectorAll('input')
    for (const input of [filter!, free!]) {
      input.value = '  '
      input.dispatchEvent(new Event('input', { bubbles: true }))
      flush()
    }
    button('Clear Keys').click()
    flush()
    expect(filter!.value).toBe('')
    expect(free!.value).toBe('  ')
  })

  it('clears a missing sort value until the typed option returns', () => {
    const [show, setShow] = createSignal(false)
    mount('dark', () => (
      <PanelSort
        label="Sort"
        options={[
          { value: 1, label: 'Number' },
          ...(show() ? [{ value: '1', label: 'String' }] : []),
        ]}
        value="1"
        onChange={() => {}}
      />
    ))
    const select = host.querySelector('select')!
    expect(select.selectedIndex).toBe(-1)
    setShow(true)
    flush()
    expect(select.selectedIndex).toBe(1)
    setShow(false)
    flush()
    expect(select.selectedIndex).toBe(-1)
  })

  it('keeps the focused tab across count updates and uses the new tab order', () => {
    const [value, setValue] = createSignal<string | number>(1)
    const [count, setCount] = createSignal(0)
    const [reverse, setReverse] = createSignal(false)
    const [disabled, setDisabled] = createSignal(false)
    mount('light', () => (
      <PanelTabs
        label="Views"
        options={(() => {
          const items = [
            {
              value: 1,
              label: 'Number',
              panelId: 'number',
              disabled: disabled(),
            },
            { value: '1', label: 'String ' + count(), panelId: 'string' },
            { value: 2, label: 'Other', panelId: 'other', disabled: reverse() },
          ]
          return reverse() ? items.reverse() : items
        })()}
        value={value()}
        onChange={setValue}
      />
    ))
    const first = host.querySelector<HTMLButtonElement>(
      '[aria-controls=number]',
    )!
    const second = host.querySelector<HTMLButtonElement>(
      '[aria-controls=string]',
    )!
    first.focus()
    first.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
    )
    setCount(2)
    flush()
    expect(second).toHaveFocus()
    expect(second).toHaveTextContent('String 2')
    setReverse(true)
    flush()
    expect(host.querySelector('[role=tab]')).toBeDisabled()
    expect(second).toHaveFocus()
    second.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
    )
    expect(first).toHaveFocus()
    setDisabled(true)
    flush()
    expect(second).toHaveFocus()
    expect(second.tabIndex).toBe(0)
  })

  it('moves focus when a tab becomes disabled in the same options array', () => {
    const [disabled, setDisabled] = createSignal(false)
    const options = [
      {
        value: 1,
        label: 'One',
        panelId: 'first',
        get disabled() {
          return disabled()
        },
      },
      { value: 2, label: 'Two', panelId: 'second' },
    ]
    mount('light', () => (
      <PanelTabs
        label="Views"
        options={options}
        value={1}
        onChange={() => {}}
      />
    ))
    const [first, second] =
      host.querySelectorAll<HTMLButtonElement>('[role=tab]')
    first!.focus()
    setDisabled(true)
    flush()
    expect(first).toBeDisabled()
    expect(second).toHaveAttribute('tabindex', '0')
    expect(second).toHaveFocus()
  })

  it('moves focus and selection across enabled tabs', () => {
    const [value, setValue] = createSignal<number>(1)
    const change = vi.fn<(next: number) => void>((next: number) =>
      setValue(next),
    )
    mount('dark', () => (
      <PanelTabs<number>
        label="Views"
        options={[
          { value: 1, label: 'One', panelId: 'first' },
          { value: 2, label: 'Two', panelId: 'second', disabled: true },
          { value: 3, label: 'Three', panelId: 'third' },
        ]}
        value={value()}
        onChange={change}
      />
    ))
    const first = host.querySelector<HTMLButtonElement>(
      '[aria-controls=first]',
    )!
    const last = host.querySelector<HTMLButtonElement>('[aria-controls=third]')!
    first.focus()
    for (const [key, target] of [
      ['ArrowRight', last],
      ['Home', first],
      ['End', last],
      ['ArrowRight', first],
      ['ArrowLeft', last],
    ] as const) {
      document.activeElement!.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true }),
      )
      expect(target).toHaveFocus()
      expect(target).toHaveAttribute('aria-selected', 'true')
      expect(host.querySelectorAll('[role=tab][tabindex="0"]')).toHaveLength(1)
    }
    expect(change.mock.calls).toStrictEqual([[3], [1], [3], [1], [3]])
  })

  it('keeps navigation, disclosure, status and selection independent', () => {
    const [expanded, setExpanded] = createSignal(false)
    const toggle = vi.fn<(id: number, next: boolean) => void>(
      (_: number, next: boolean) => setExpanded(next),
    )
    const select = vi.fn<(id: number) => void>()
    const navigate = vi.fn<() => void>()
    const count = vi.fn<() => void>()
    mount('light', () => (
      <PanelRow
        id={0}
        label="Root"
        expanded={expanded()}
        onToggle={toggle}
        selected
        onSelect={select}
        leading="A"
        status={<StatusIndicator tone="success" label="Ready" />}
        badges={<StatusCount label="Active" count={0} />}
        metadata="Path"
        timing={<PanelTiming items={[{ label: 'Age', value: '2s' }]} />}
        actions={
          <PanelAction label="Visit" onClick={navigate}>
            Go
          </PanelAction>
        }
      >
        <PanelRow id="0" label="Child" depth={1} />
        <StatusCount label="Errors" count={0} selected onClick={count} />
      </PanelRow>
    ))
    expect(host).toHaveTextContent('Active 0')
    expect(host).toHaveTextContent('Ready')
    expect(host).toHaveTextContent('Path')
    expect(host).toHaveTextContent('Age 2s')
    expect(host).not.toHaveTextContent('Child')
    const row = host.querySelector<HTMLButtonElement>(
      'button[data-tsd-selected]',
    )!
    expect(row).toHaveAccessibleName('Root')
    expect(row.parentElement).toBe(button('Visit').parentElement)
    row.click()
    button('Visit').click()
    button('Expand Root').click()
    expect(button('Collapse Root')).toHaveAttribute('aria-expanded', 'true')
    expect(host).toHaveTextContent('Child')
    host
      .querySelector<HTMLButtonElement>('button:last-child[aria-pressed]')!
      .click()
    expect(count).toHaveBeenCalledTimes(1)
    expect(toggle.mock.calls).toStrictEqual([[0, true]])
    expect(select.mock.calls).toStrictEqual([[0]])
    expect(navigate).toHaveBeenCalledTimes(1)
    for (const control of host.querySelectorAll('button')) {
      expect(control).toHaveAttribute('data-tsd-control')
      expect(control.type).toBe('button')
    }
  })

  it('updates details and renders empty content', () => {
    const [value, setValue] = createSignal(0)
    mount('dark', () => (
      <PanelDetails title="Match" description="Current" actions="Tools">
        <DetailRow label="Index" value={value()} />
        <PanelEmptyState>No data</PanelEmptyState>
      </PanelDetails>
    ))
    expect(
      host.querySelector('section[data-tsd-surface] h3[data-tsd-separator]'),
    ).toHaveTextContent('Match')
    expect(host.querySelector('dd')).toHaveTextContent('0')
    setValue(2)
    flush()
    expect(host.querySelector('dd')).toHaveTextContent('2')
    expect(host).toHaveTextContent('No data')
  })

  it('calls the latest `onClick` of the header logo', () => {
    const first = vi.fn<() => void>()
    const second = vi.fn<() => void>()
    const [onClick, setOnClick] = createSignal<() => void>(() => first)
    mount('dark', () => (
      <HeaderLogo flavor={{ light: '#000', dark: '#fff' }} onClick={onClick()}>
        Query
      </HeaderLogo>
    ))
    setOnClick(() => second)
    flush()
    host.querySelector('button')!.click()

    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledTimes(1)
  })

  it('should call the HeaderLogo onClick with the button as this', () => {
    const onClick = vi.fn<() => void>()
    mount('dark', () => (
      <HeaderLogo flavor={{ light: '#000', dark: '#fff' }} onClick={onClick}>
        Query
      </HeaderLogo>
    ))
    const logo = host.querySelector('button')!
    logo.click()

    expect(onClick).toHaveBeenCalledTimes(1)
    expect(onClick.mock.contexts[0]).toBe(logo)
  })
})
