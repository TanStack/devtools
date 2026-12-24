// cspell:ignore postsproducts productsposts
import { render } from '@solidjs/web'
import { For, createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it } from 'vitest'
import {
  CopyButton,
  JsonTree,
  ListDetailPanel,
  MultiColumnPanel,
  PanelDetails,
  PanelFilter,
  PanelRow,
  PanelTabs,
  PanelTiming,
  PanelToolbar,
  SortDirectionButton,
  ThemeContextProvider,
} from '../src'
import type { JSX } from '@solidjs/web'

describe('Shared panels', () => {
  const root = document.createElement('div')
  let dispose: (() => void) | undefined

  function mount(content: () => JSX.Element) {
    const [theme, setTheme] = createSignal<'light' | 'dark'>('light')
    document.body.append(root)
    dispose = render(
      () => (
        <ThemeContextProvider theme={theme()}>{content()}</ThemeContextProvider>
      ),
      root,
    )
    flush()
    return setTheme
  }

  afterEach(() => {
    dispose?.()
    root.remove()
  })

  function click(name: string) {
    const button = [...root.querySelectorAll('button')].find(
      (el) => el.textContent === name || el.getAttribute('aria-label') === name,
    )
    if (!button) throw new Error('Missing button ' + name)
    button.click()
    flush()
  }

  it('filters and sorts queries and shows the value saved by the caller', () => {
    const [filter, setFilter] = createSignal('')
    const [direction, setDirection] = createSignal<'asc' | 'desc'>('asc')
    const [selected, select] = createSignal('')
    const [values, setValues] = createSignal<Record<string, number>>({
      posts: 1,
      products: 2,
      users: 3,
    })
    const rows = () =>
      Object.keys(values())
        .filter((key) => key.startsWith(filter()))
        .sort((a, b) =>
          direction() === 'asc' ? a.localeCompare(b) : b.localeCompare(a),
        )
    const setTheme = mount(() => (
      <ListDetailPanel
        toolbar={
          <PanelToolbar>
            <PanelFilter label="Filter" value={filter()} onChange={setFilter} />
            <SortDirectionButton
              label="Sort"
              direction={direction()}
              onChange={setDirection}
            />
          </PanelToolbar>
        }
        list={
          <div>
            <For each={rows()}>
              {(id) => (
                <PanelRow
                  id={id}
                  label={id}
                  selected={selected() === id}
                  onSelect={select}
                />
              )}
            </For>
          </div>
        }
        details={
          selected() && (
            <PanelDetails
              title={selected()}
              actions={<CopyButton value={selected()} label="Copy key" />}
            >
              <JsonTree
                copyable
                editKey={selected()}
                value={values()[selected()]}
                onEdit={(_, next) => {
                  if (typeof next === 'number')
                    setValues((old) => ({ ...old, [selected()]: next }))
                }}
              />
            </PanelDetails>
          )
        }
      />
    ))
    const input = root.querySelector('input')!
    input.value = 'p'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    expect(root).not.toHaveTextContent('users')
    expect(root).toHaveTextContent('postsproducts')
    click('Sort')
    expect(root).toHaveTextContent('productsposts')
    click('products')
    click('Edit')
    root.querySelector('textarea')!.value = '42'
    click('Save')
    setTheme('dark')
    flush()
    expect(root.querySelector('section')).toHaveTextContent('42')
    const buttons = root.querySelectorAll<HTMLButtonElement>(
      'button[data-copy-state]',
    )
    expect(buttons).toHaveLength(2)
    for (const button of buttons) {
      expect(button.tabIndex).toBe(0)
      expect(button).toHaveAccessibleName()
      button.focus()
      expect(button).toHaveFocus()
    }
    click('posts')
    expect(root.querySelector('section')).not.toHaveTextContent('42')
    click('products')
    expect(root.querySelector('section')).toHaveTextContent('42')
  })

  it('expands routes and updates timing, loader data and params for each match', () => {
    const [tab, setTab] = createSignal<'routes' | 'matches'>('routes')
    const [expanded, setExpanded] = createSignal(false)
    const [id, select] = createSignal(1)
    const matches = [
      { id: 1, time: '12 ms', loader: 'Apples' },
      { id: 2, time: '35 ms', loader: 'Pears' },
    ]
    const current = () => matches.find((match) => match.id === id())!
    mount(() => (
      <MultiColumnPanel
        overview={
          <PanelTabs
            label="View"
            options={[
              { value: 'routes', label: 'Routes', panelId: 'routes' },
              { value: 'matches', label: 'Matches', panelId: 'matches' },
            ]}
            value={tab()}
            onChange={setTab}
          />
        }
        list={
          tab() === 'routes' ? (
            <div id="routes">
              <PanelRow
                id="/"
                label="Root"
                expanded={expanded()}
                onToggle={(_, next) => setExpanded(next)}
              />
              {expanded() && <PanelRow id="fruit" label="Fruit" depth={1} />}
            </div>
          ) : (
            <div id="matches">
              <For each={matches}>
                {(match) => (
                  <PanelRow
                    id={match.id}
                    label={'Match ' + match.id}
                    selected={match.id === id()}
                    onSelect={select}
                  />
                )}
              </For>
            </div>
          )
        }
        details={
          tab() === 'matches' && (
            <PanelDetails title="Match details">
              <PanelTiming items={[{ label: 'Load', value: current().time }]} />
              <JsonTree label="Loader" value={current().loader} />
              <JsonTree label="Parameter" value={'fruit-' + id()} />
            </PanelDetails>
          )
        }
      />
    ))
    expect(root).not.toHaveTextContent('Fruit')
    click('Expand Root')
    expect(root).toHaveTextContent('Fruit')
    click('Matches')
    expect(root).toHaveTextContent(/12 ms.*Apples.*fruit-1/)
    click('Match 2')
    expect(root).toHaveTextContent(/35 ms.*Pears.*fruit-2/)
    expect(root).not.toHaveTextContent('Apples')
  })
})
