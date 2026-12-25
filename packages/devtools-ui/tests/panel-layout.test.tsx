// cspell:ignore Queryv
import { render } from '@solidjs/web'
import { For, Show, createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PanelHeader } from '../src/components/panel-header'
import {
  ListDetailPanel,
  MultiColumnPanel,
} from '../src/components/panel-layout'
import { PanelResizeHandle } from '../src/components/panel-resize-handle'
import { ThemeContextProvider } from '../src/components/theme'
import type { JSX } from '@solidjs/web'

const root = document.createElement('div')
let dispose: (() => void) | undefined
function mount(content: () => JSX.Element) {
  const [theme, setTheme] = createSignal<'light' | 'dark'>('light')
  document.body.appendChild(root)
  dispose = render(
    () => (
      <ThemeContextProvider theme={theme()}>{content()}</ThemeContextProvider>
    ),
    root,
  )
  flush()
  return setTheme
}

describe('Panel layouts', () => {
  afterEach(() => {
    dispose?.()
    root.remove()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  function key(target: Element, value: string) {
    target.dispatchEvent(
      new KeyboardEvent('keydown', { key: value, bubbles: true }),
    )
    flush()
  }

  it.each([ListDetailPanel, MultiColumnPanel])(
    'updates resolved slots in %s',
    (Panel) => {
      vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800)
      const [visible, show] = createSignal(false)
      mount(() => (
        <Panel
          resizable
          list={<ul />}
          details={<Show when={visible()}>0</Show>}
        />
      ))
      expect(root.querySelectorAll('[data-tsd-pane]')).toHaveLength(1)
      expect(root.querySelector('[data-tsd-separator]')).toBeNull()
      show(true)
      flush()
      expect(root.querySelector('[data-tsd-pane=details]')).toHaveTextContent(
        '0',
      )
      expect(root.querySelectorAll('[role=separator]')).toHaveLength(1)
      show(false)
      flush()
      expect(root.querySelectorAll('[data-tsd-pane]')).toHaveLength(1)
    },
  )

  it('keeps zero and omits empty strings, lists and hidden content', () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800)
    const [items, setItems] = createSignal<Array<string>>([])
    mount(() => (
      <MultiColumnPanel
        resizable
        overview=""
        list={0}
        details={<For each={items()}>{(item) => <span>{item}</span>}</For>}
        auxiliary={<Show when={false}>Hidden</Show>}
      />
    ))
    expect(root.querySelectorAll('[data-tsd-pane]')).toHaveLength(1)
    expect(root.textContent).toBe('0')
    expect(root.querySelector('[role=separator]')).toBeNull()
    setItems(['First'])
    flush()
    expect(root.textContent).toBe('0First')
    expect(root.querySelectorAll('[role=separator]')).toHaveLength(1)
  })

  it('reserves space for wrapped controls and the standalone handle', () => {
    const [height, setHeight] = createSignal(300)
    let top = 100
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        return new DOMRect(
          0,
          0,
          800,
          this.textContent === 'HeaderFilter'
            ? top
            : this.textContent === 'Footer'
              ? 24
              : 0,
        )
      },
    )
    mount(() => (
      <ListDetailPanel
        mode="standalone"
        height={height()}
        onHeightChange={setHeight}
        header="Header"
        toolbar="Filter"
        list="List"
        footer="Footer"
      />
    ))
    const handle = root.querySelector('[role=separator]')!
    key(handle, 'Home')
    expect(height()).toBe(172)
    top = 160
    window.dispatchEvent(new Event('resize'))
    flush()
    expect(handle).toHaveAttribute('aria-valuemin', '232')
    expect(Number(handle.getAttribute('aria-valuenow'))).toBe(232)
    key(handle, 'ArrowDown')
    expect(height()).toBe(242)
    const panel = root.querySelector<HTMLElement>('[data-tsd-surface]')!
    panel.style.padding = '12px'
    window.dispatchEvent(new Event('resize'))
    flush()
    expect(handle).toHaveAttribute('aria-valuemin', '256')
    Object.assign(handle, {
      setPointerCapture: vi.fn<(id: number) => void>(),
      hasPointerCapture: () => false,
    })
    for (const [type, clientY] of [
      ['pointerdown', 256],
      ['pointermove', 0],
      ['pointerup', 0],
    ] as const) {
      handle.dispatchEvent(
        Object.assign(new MouseEvent(type, { clientY, bubbles: true }), {
          pointerId: 1,
        }),
      )
    }
    flush()
    expect(height()).toBe(256)
  })

  it('lets short embedded panels scroll past wrapped controls to stacked panes', () => {
    mount(() => (
      <div style={{ height: '60px' }}>
        <ListDetailPanel header="Header" list="List" details="Details" />
      </div>
    ))
    const row = root.querySelector('[data-tsd-pane]')!.parentElement!
    expect(row).toHaveStyle({ flexDirection: 'column', minHeight: '81px' })
    expect(row.parentElement!).toHaveStyle({ overflow: 'auto', minHeight: '0' })
    expect(root.querySelector('[role=separator]')).toBeNull()
  })

  it('mounts each slot once and updates bounds when a pane appears', () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800)
    const [selected, select] = createSignal(false)
    const mounted = vi.fn<() => void>()
    function List() {
      mounted()
      return <ul />
    }
    mount(() => (
      <MultiColumnPanel
        resizable
        overview="Overview"
        list={<List />}
        details={selected() && 'Details'}
      />
    ))
    const handle = root.querySelector('[role=separator]')!
    key(handle, 'ArrowRight')
    expect(Number(handle.getAttribute('aria-valuenow'))).toBe(406)
    select(true)
    flush()
    expect(root.querySelectorAll('[role=separator]')).toHaveLength(2)
    expect(Number(handle.getAttribute('aria-valuenow'))).toBeCloseTo(784 / 3)
    expect(mounted).toHaveBeenCalledTimes(1)
  })

  it('keeps header actions independent and omits missing buttons', () => {
    const settings = vi.fn<() => void>()
    const popout = vi.fn<() => void>()
    const close = vi.fn<() => void>()
    const [visible, setVisible] = createSignal(true)
    mount(() => (
      <PanelHeader
        logo="Logo"
        title="Query"
        version="v5"
        actions="Extra"
        onSettings={settings}
        onPopout={popout}
        onClose={visible() ? close : undefined}
      >
        Tabs
      </PanelHeader>
    ))
    expect(root.textContent).toContain('LogoQueryv5TabsExtra')
    const buttons = root.querySelectorAll('button')
    expect(Array.from(buttons, (button) => button.textContent)).toStrictEqual([
      'Settings',
      'Pop out',
      'Close',
    ])
    buttons[0]!.click()
    expect(settings).toHaveBeenCalledTimes(1)
    expect(popout).not.toHaveBeenCalled()
    expect(close).not.toHaveBeenCalled()
    buttons[1]!.click()
    buttons[2]!.click()
    expect(popout).toHaveBeenCalledTimes(1)
    expect(close).toHaveBeenCalledTimes(1)
    setVisible(false)
    flush()
    expect(root.querySelectorAll('button')).toHaveLength(2)
  })

  it('keeps a single empty list and adds live details in reading order', () => {
    const [selection, select] = createSignal<string>()
    mount(() => (
      <ListDetailPanel
        resizable
        header="Header"
        toolbar="Tools"
        list={<ul />}
        details={selection()}
        footer="Footer"
      />
    ))
    expect(root.querySelectorAll('[data-tsd-pane]')).toHaveLength(1)
    expect(root.querySelector('[data-tsd-separator]')).toBeNull()
    select('Selected')
    flush()
    expect(root.textContent).toBe('HeaderToolsSelectedFooter')
    expect(root.querySelectorAll('[data-tsd-pane]')).toHaveLength(2)
    select(undefined)
    flush()
    expect(root.querySelectorAll('[data-tsd-pane]')).toHaveLength(1)
  })

  it('keeps four independent panes and their sizes across theme and width changes', () => {
    let width = 1000
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(
      () => width,
    )
    const disconnect = vi.fn<() => void>()
    let measure!: () => void
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          measure = callback
        }
        observe() {}
        disconnect = disconnect
      },
    )
    const setTheme = mount(() => (
      <MultiColumnPanel
        resizable
        overview="State"
        list="List"
        details="Details"
        auxiliary="Search"
      />
    ))
    const panes = root.querySelectorAll<HTMLElement>('[data-tsd-pane]')
    expect(Array.from(panes, (p) => p.textContent)).toStrictEqual([
      'State',
      'List',
      'Details',
      'Search',
    ])
    for (const pane of panes) expect(pane).toHaveStyle({ overflow: 'auto' })
    const handles = root.querySelectorAll('[role=separator]')
    expect(handles).toHaveLength(3)
    const handle = handles[0]!
    key(handle, 'End')
    expect(Number(handle.getAttribute('aria-valuenow'))).toBe(328)
    const size = panes[0]!.style.flex
    setTheme('dark')
    flush()
    expect(root.querySelector('[role=separator]')).toBe(handle)
    expect(panes[0]!).toHaveStyle({ flex: size })
    width = 350
    measure()
    flush()
    expect(root.querySelector('[role=separator]')).toBeNull()
    expect(panes[0]!.parentElement!).toHaveStyle({ flexDirection: 'column' })
    dispose?.()
    dispose = undefined
    expect(disconnect).toHaveBeenCalledTimes(1)
  })

  it('reports controlled standalone height changes only on the vertical axis', () => {
    const change = vi.fn<(value: number) => void>()
    mount(() => (
      <ListDetailPanel
        mode="standalone"
        height={300}
        onHeightChange={change}
        list="Items"
      />
    ))
    const handle = root.querySelector('[role=separator]')!
    expect(handle).toHaveAccessibleName('Resize panel')
    key(handle, 'ArrowLeft')
    expect(change).not.toHaveBeenCalled()
    key(handle, 'ArrowDown')
    expect(change).toHaveBeenLastCalledWith(310)
    key(handle, 'Home')
    expect(change).toHaveBeenLastCalledWith(100)
  })

  it('bounds pointer movement and releases capture on cancel and disposal', () => {
    const change = vi.fn<(value: number) => void>()
    mount(() => (
      <PanelResizeHandle
        label="Resize list"
        orientation="vertical"
        min={100}
        value={200}
        max={300}
        onChange={change}
      />
    ))
    const handle = root.querySelector('[data-tsd-separator=resize]')!
    const release = vi.fn<(id: number) => void>()
    Object.assign(handle, {
      setPointerCapture: vi.fn<() => void>(),
      hasPointerCapture: () => true,
      releasePointerCapture: release,
    })
    function pointer(type: string, clientX: number) {
      handle.dispatchEvent(
        Object.assign(new MouseEvent(type, { clientX, bubbles: true }), {
          pointerId: 5,
        }),
      )
    }
    pointer('pointerdown', 200)
    pointer('pointermove', 500)
    expect(change).toHaveBeenLastCalledWith(300)
    pointer('pointermove', 0)
    expect(change).toHaveBeenLastCalledWith(100)
    pointer('pointercancel', 0)
    pointer('pointermove', 250)
    expect(change).toHaveBeenCalledTimes(2)
    expect(release).toHaveBeenCalledWith(5)
    pointer('pointerdown', 200)
    dispose?.()
    dispose = undefined
    expect(release).toHaveBeenCalledTimes(2)
  })
})
