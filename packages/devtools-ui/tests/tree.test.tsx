// cspell:ignore İXİX
import { render } from '@solidjs/web'
import { createSignal, createStore, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CopyButton } from '../src/components/copy-button'
import { ThemeContextProvider } from '../src/components/theme'
import { JsonTree } from '../src/components/tree'
import type { JSX } from '@solidjs/web'
// types
import type { CollapsiblePaths } from '../src/utils/deep-keys'

let container: HTMLDivElement
let dispose: () => void

function renderTree<TData, TName extends CollapsiblePaths<TData>>(
  value: any,
  extraProps: {
    defaultExpansionDepth?: number
    collapsePaths?: Array<TName>
    config?: { dateFormat?: string }
    copyable?: boolean
    theme?: 'light' | 'dark'
  } = {},
) {
  const { theme = 'light', ...treeProps } = extraProps
  container = document.createElement('div')
  document.body.appendChild(container)
  dispose = render(
    () => (
      <ThemeContextProvider theme={theme}>
        <JsonTree value={value} {...treeProps} />
      </ThemeContextProvider>
    ),
    container,
  )
  return container
}

describe('JsonTree', () => {
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'clipboard')
    vi.restoreAllMocks()
    dispose()
    container.remove()
  })

  function mount(view: () => JSX.Element) {
    container = document.createElement('div')
    document.body.appendChild(container)
    dispose = render(
      () => <ThemeContextProvider theme="light">{view()}</ThemeContextProvider>,
      container,
    )
  }
  function button(name: string) {
    const target = [...container.querySelectorAll('button')].find(
      (el) => el.textContent === name,
    )
    if (!target) throw new Error('Missing button ' + name)
    return target
  }

  it.each(['array', 'record', 'iterator'])(
    'resets a paged %s only when the effective page size changes',
    (kind) => {
      const items = ['first', 'second', 'third', 'fourth', 'fifth']
      const value =
        kind === 'array'
          ? items
          : kind === 'record'
            ? { ...items }
            : items.values()
      const [size, setSize] = createSignal(1)
      mount(() => <JsonTree value={value} pageSize={size()} />)
      button('Show more').click()
      flush()
      setSize(1.5)
      flush()
      expect(container.textContent).toContain('second')
      setSize(2)
      flush()
      expect(container.textContent).toContain('second')
      expect(container.textContent).not.toContain('third')
    },
  )

  it.each([
    ['k', 'KK', 'K'],
    ['i', 'İİ', 'İ'],
    ['x', 'İXİX', 'X'],
    ['i\u0307x', 'İXİX', 'İX'],
  ])(
    'highlights the original text for a search for %s',
    (search, text, match) => {
      mount(() => <JsonTree value={{ [text]: text }} search={search} />)
      const marks = Array.from(
        container.querySelectorAll('mark'),
        (el) => el.textContent,
      )
      expect(marks).toStrictEqual([match, match, match, match])
    },
  )

  it('merges highlights that overlap in the original text', () => {
    const text = '\u0130\u0130\u0130'
    mount(() => <JsonTree value={{ text }} search={'\u0307i'} />)
    const marks = container.querySelectorAll('mark')
    expect(marks).toHaveLength(1)
    expect(marks[0]).toHaveTextContent(text)
  })

  it('searches before paging and restores closed branches', () => {
    const [state, update] = createStore({ search: '' })
    mount(() => (
      <JsonTree
        value={{ one: 1, two: { key: 'a.[b]' } }}
        collapsePaths={['two']}
        pageSize={1}
        search={state.search}
        label="Root"
      />
    ))
    expect(container.textContent).toContain('Root')
    expect(container.textContent).not.toContain('two')
    update((s) => {
      s.search = '.[b]'
    })
    flush()
    expect(container.querySelector('mark')?.textContent).toBe('.[b]')
    update((s) => {
      s.search = ''
    })
    flush()
    button('Show more').click()
    expect(container.textContent).toContain('two')
    expect(container.textContent).not.toContain('a.[b]')
  })

  it('opens ancestors, respects collapse and keeps custom content', () => {
    mount(() => (
      <JsonTree
        value={{ user: { info: { name: 'Ada' }, hidden: { secret: 1 } } }}
        defaultExpansionDepth={0}
        expandPaths={['user.info', 'user.hidden']}
        collapsePaths={['user.hidden']}
        renderLabel={(n) => (n.key === 'info' ? 'Profile' : undefined)}
        renderValue={(n) => (n.value === 'Ada' ? 'Custom' : undefined)}
      />
    ))
    expect(container.textContent).toContain('Profile')
    expect(container.textContent).toContain('Custom')
    expect(container.textContent).not.toContain('secret')
    expect(container.textContent).not.toContain('Edit')
  })

  it('keeps holes and accessors distinct and read-only', () => {
    const items = new Array<string>(3)
    const get = vi.fn<() => string>(() => 'hidden')
    Object.defineProperty(items, 1, { get })
    items[2] = 'last'
    mount(() => <JsonTree value={items} onEdit={vi.fn<() => void>()} />)
    expect(container.textContent).toContain('[Empty]')
    expect(container.textContent.match(/\[Accessor\]/g)).toHaveLength(1)
    expect(container.textContent).toMatch(/2.*last/)
    expect(container.textContent.match(/Edit/g)).toHaveLength(1)
    expect(get).not.toHaveBeenCalled()
  })

  it.each([new Map(), new Set()])(
    'shows a collection proxy as an empty object',
    (collection) => {
      renderTree(new Proxy(collection, {}))
      expect(container.textContent).toContain('{}')
    },
  )

  it.each(['', 'missing'])(
    'retires replaced cursors after the last alias for query "%s"',
    async (search) => {
      const close = vi.fn<() => IteratorResult<number>>(() => ({
        done: true,
        value: undefined,
      }))
      const factory = vi.fn<() => Iterator<number>>(() => ({
        next: () => ({ done: false as const, value: 1 }),
        return: close,
      }))
      const child = { [Symbol.iterator]: factory }
      const [value, setValue] = createSignal<unknown>(child)
      mount(() => <JsonTree value={value()} pageSize={2} search={search} />)
      setValue({ left: child, right: child })
      flush()
      await Promise.resolve()
      setValue({ right: child })
      flush()
      await Promise.resolve()
      expect(close).not.toHaveBeenCalled()
      expect(factory).toHaveBeenCalledTimes(1)
      setValue({ right: 1 })
      flush()
      await Promise.resolve()
      expect(close).toHaveBeenCalledTimes(1)
      setValue(child)
      flush()
      expect(factory).toHaveBeenCalledTimes(2)
      setValue(null)
      flush()
      await Promise.resolve()
      expect(close).toHaveBeenCalledTimes(2)
    },
  )

  it.each(['unfinished', 'finished', 'failed'])(
    'starts fresh after the %s factory stream retires',
    async (state) => {
      let session = 'first'
      let index = 0
      const iterator = {
        next() {
          if (index++ > 0) {
            if (state === 'failed') throw new Error('failed')
            if (state === 'finished')
              return { done: true as const, value: undefined }
          }
          return { done: false as const, value: session }
        },
      }
      const child = {
        [Symbol.iterator]() {
          index = 0
          return iterator
        },
      }
      const [value, setValue] = createSignal<unknown>(child)
      mount(() => <JsonTree value={value()} pageSize={1} />)
      expect(container.textContent).toContain('first')
      setValue(null)
      flush()
      await Promise.resolve()
      session = 'second'
      setValue(child)
      flush()
      expect(container.textContent).toContain('second')
      expect(container.textContent).not.toContain('first')
    },
  )

  it('reads an iterator return getter once and preserves its receiver', async () => {
    const close = vi.fn<() => void>()
    const get = vi.fn<() => typeof close>(() => close)
    const iterator = Object.defineProperty(
      { next: () => ({ done: false as const, value: 1 }) },
      'return',
      { get },
    )
    const [value, setValue] = createSignal<unknown>({
      [Symbol.iterator]: () => iterator,
    })
    mount(() => <JsonTree value={value()} pageSize={1} />)
    setValue(null)
    flush()
    await Promise.resolve()
    expect(get).toHaveBeenCalledTimes(1)
    expect(close.mock.contexts).toStrictEqual([iterator])
  })

  it.each([true, false])(
    'shares buffered values when the other row borrows the iterator (%s)',
    async (direct) => {
      function* items() {
        yield 'first'
        yield 'second'
        yield 'third'
        yield 'fourth'
      }
      const iterator = items()
      const close = vi.spyOn(iterator, 'return')
      const left = { [Symbol.iterator]: () => iterator }
      const right = direct ? iterator : { [Symbol.iterator]: () => iterator }
      const [value, setValue] = createSignal<unknown>({ left, right })
      mount(() => (
        <JsonTree value={value()} pageSize={1} defaultExpansionDepth={3} />
      ))
      const more = [...container.querySelectorAll('button')].filter(
        (b) => b.textContent === 'Show more',
      )
      more.at(-1)!.click()
      expect(container.textContent).toContain('right')
      setValue({ right })
      flush()
      await Promise.resolve()
      expect(close).not.toHaveBeenCalled()
      expect(container.textContent).toContain('first')
      button('Show more').click()
      expect(container.textContent).toContain('second')
      button('Show more').click()
      expect(container.textContent).toContain('third')
      setValue(null)
      flush()
      await Promise.resolve()
      expect(close).toHaveBeenCalledTimes(direct ? 0 : 1)
    },
  )

  it('closes only unfinished factory iterators on disposal', () => {
    function* items() {
      yield 1
      yield 2
      yield 3
      yield 4
      yield 5
    }
    const owned = items()
    const borrowed = items()
    const close = vi.spyOn(owned, 'return')
    const other = vi.spyOn(borrowed, 'return')
    const child = { [Symbol.iterator]: () => owned }
    mount(() => (
      <JsonTree
        value={{ child, alias: child, borrowed }}
        pageSize={3}
        defaultExpansionDepth={2}
      />
    ))
    expect(container.textContent).toContain('borrowed')
    expect(close).not.toHaveBeenCalled()
    dispose()
    dispose = () => {}
    expect(close).toHaveBeenCalledTimes(1)
    expect(other).not.toHaveBeenCalled()
    expect(borrowed.next().value).toBe(5)
  })

  it('forgets finished and failed cursors and continues after a close throws', () => {
    function* items() {
      yield 1
      yield 2
      yield 3
      yield 4
      yield 5
    }
    const finished = [1].values()
    const failed = items()
    const broken = items()
    const last = items()
    const done = vi.fn<() => IteratorResult<number>>(() => ({
      done: true,
      value: undefined,
    }))
    Object.defineProperty(finished, 'return', { value: done })
    vi.spyOn(failed, 'next').mockImplementation(() => {
      throw new Error('read')
    })
    const failedClose = vi.spyOn(failed, 'return')
    const brokenClose = vi.spyOn(broken, 'return').mockImplementation(() => {
      throw new Error('close')
    })
    const lastClose = vi.spyOn(last, 'return')
    const value = [finished, failed, broken, last].map((iterator) => ({
      [Symbol.iterator]: () => iterator,
    }))
    mount(() => (
      <JsonTree value={value} pageSize={4} defaultExpansionDepth={2} />
    ))
    expect(container.querySelector('[role="alert"]')).toHaveTextContent(
      'Could not read iterable',
    )
    dispose()
    dispose = () => {}
    expect(done).not.toHaveBeenCalled()
    expect(failedClose).not.toHaveBeenCalled()
    expect(brokenClose).toHaveBeenCalledTimes(1)
    expect(lastClose).toHaveBeenCalledTimes(1)
  })

  it('reports a failed iterator factory once across shared branches', () => {
    const factory = vi.fn<() => never>(() => {
      throw new Error('unavailable')
    })
    const child = { [Symbol.iterator]: factory }
    mount(() => <JsonTree value={{ first: child, second: child }} />)
    expect(container.querySelectorAll('[role="alert"]')).toHaveLength(2)
    expect(factory).toHaveBeenCalledTimes(1)
  })

  it.each([
    [1, 0],
    [3, 1],
  ])('keeps the first %i items when next throws', (count, clicks) => {
    let reads = 0
    function* items() {
      while (++reads <= count) yield 'item-' + reads
      throw new Error('interrupted')
    }
    const value = items()
    mount(() => <JsonTree value={value} pageSize={2} />)
    for (let i = 0; i < clicks; i++) button('Show more').click()
    expect(container.textContent).toContain('item-1')
    expect(container.textContent).toContain('item-' + count)
    expect(container.querySelector('[role="alert"]')).toHaveTextContent(
      'Could not read iterable',
    )
    expect(container.textContent).not.toContain('Show more')
    expect(reads).toBe(count + 1)
  })

  it('limits iterator reads and searches loaded entries', () => {
    let reads = 0
    function* numbers() {
      while (reads < 100) yield ++reads
    }
    const value = numbers()
    mount(() => <JsonTree value={value} pageSize={2} search="4" />)
    expect(reads).toBe(3)
    button('Show more').click()
    expect(reads).toBe(5)
    expect(container.querySelector('mark')?.textContent).toBe('4')
  })

  it('keeps shared branches and skips unsafe actions', () => {
    const shared = { count: 3n }
    const loop: Record<string, unknown> = {}
    loop.self = loop
    mount(() => (
      <JsonTree
        value={
          new Map<string, unknown>([
            ['left', shared],
            ['right', shared],
            ['cycle', loop],
            ['items', new Set(['first', 'second'])],
          ])
        }
        defaultExpansionDepth={3}
        onEdit={vi.fn<() => void>()}
        onClear={vi.fn<() => void>()}
        onDelete={vi.fn<() => void>()}
      />
    ))
    expect(container.textContent.match(/3n/g)).toHaveLength(2)
    expect(container.textContent).toContain('[Circular]')
    expect(container.textContent).toContain('left')
    expect(container.textContent).toContain('second')
    expect(container.textContent).not.toMatch(/Edit|Clear|Delete/)
  })

  it('keeps original path segments after nested filtering', () => {
    const edit = vi.fn<() => void>(),
      remove = vi.fn<() => void>()
    mount(() => (
      <JsonTree
        value={{ 'a.b': { '0': [1, 2] } }}
        defaultExpansionDepth={4}
        filter={(n) => n.value !== 1}
        onEdit={edit}
        onDelete={remove}
        canEdit={(n) => n.value === 2}
      />
    ))
    button('Edit').click()
    container.querySelector('textarea')!.value = '7'
    button('Save').click()
    expect(edit).toHaveBeenCalledWith(['a.b', '0', 1], 7)
    button('Delete').click()
    expect(remove).toHaveBeenCalledWith(['a.b', '0', 1])
  })

  it('validates bulk JSON and requests clear without mutation', () => {
    const bulk = vi.fn<() => void>(),
      clear = vi.fn<() => void>(),
      value = [1]
    mount(() => <JsonTree value={value} onBulkEdit={bulk} onClear={clear} />)
    button('Bulk edit').click()
    const field = container.querySelector('textarea')!
    field.value = '['
    button('Save').click()
    expect(container.querySelector('[role=alert]')).not.toBeNull()
    expect(bulk).not.toHaveBeenCalled()
    field.value = '[2]'
    button('Save').click()
    expect(bulk).toHaveBeenCalledWith([], [2])
    button('Clear').click()
    expect(clear).toHaveBeenCalledWith([])
    expect(value).toStrictEqual([1])
  })

  it('cancels on Escape and discards stale drafts', () => {
    const [state, update] = createStore({ id: 1, value: 2 })
    const edit = vi.fn<() => void>()
    mount(() => (
      <JsonTree value={state.value} editKey={state.id} onEdit={edit} />
    ))
    const trigger = button('Edit')
    trigger.click()
    const field = container.querySelector('textarea')!
    expect(field).toHaveAttribute('data-tsd-control')
    field.focus()
    field.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    )
    expect(trigger).toHaveFocus()
    trigger.click()
    update((s) => {
      s.id++
    })
    flush()
    expect(container.querySelector('textarea')).toBeNull()
    trigger.click()
    update((s) => {
      s.value++
    })
    flush()
    expect(container.querySelector('textarea')).toBeNull()
    expect(edit).not.toHaveBeenCalled()
  })

  it('rejects a bulk draft after a store changes in place', () => {
    const [value, update] = createStore({ a: 1, b: 2 })
    const save = vi.fn<() => void>()
    mount(() => <JsonTree value={value} onBulkEdit={save} />)
    button('Bulk edit').click()
    const submit = button('Save')
    update((s) => {
      s.b = 8
    })
    flush()
    submit.click()
    expect(save).not.toHaveBeenCalled()
    expect(container.querySelector('textarea')).toBeNull()
  })

  it('discards a draft when an equal object replaces its target', () => {
    const [state, update] = createStore({ child: { a: 1 } })
    mount(() => (
      <JsonTree
        value={state}
        onBulkEdit={vi.fn<() => void>()}
        canEdit={(node) => node.key === 'child'}
      />
    ))
    button('Bulk edit').click()
    expect(container.querySelector('textarea')).toHaveValue('{\n  "a": 1\n}')
    update((s) => {
      s.child = { a: 1 }
    })
    flush()
    expect(container.querySelector('textarea')).toBeNull()
  })

  it('checks the current data on save even without a reactive update', () => {
    const value = { nested: { b: 2 } }
    const save = vi.fn<() => void>()
    mount(() => (
      <JsonTree
        value={value}
        onBulkEdit={save}
        canEdit={(node) => !node.path.length}
      />
    ))
    button('Bulk edit').click()
    value.nested.b = 8
    button('Save').click()
    expect(save).not.toHaveBeenCalled()
    expect(container.querySelector('textarea')).toBeNull()
  })

  function startChildDraft() {
    const value = { child: { a: 1 } }
    const save = vi.fn<() => void>()
    mount(() => (
      <JsonTree
        value={value}
        onBulkEdit={save}
        canEdit={(node) => node.key === 'child'}
      />
    ))
    button('Bulk edit').click()
    return { value, save }
  }

  it('rejects an equal replacement of a plain child', () => {
    const { value, save } = startChildDraft()
    value.child = { a: 1 }
    button('Save').click()
    expect(save).not.toHaveBeenCalled()
    expect(container.querySelector('textarea')).toBeNull()
  })

  it('discards a draft for a deleted child', () => {
    const { value, save } = startChildDraft()
    Reflect.deleteProperty(value, 'child')
    button('Save').click()
    expect(save).not.toHaveBeenCalled()
  })

  it('discards a draft without reading a replacement getter', () => {
    const { value, save } = startChildDraft()
    const getter = vi.fn<() => number>(() => 1)
    Object.defineProperty(value, 'child', { get: getter })
    button('Save').click()
    expect(getter).not.toHaveBeenCalled()
    expect(save).not.toHaveBeenCalled()
  })

  function startArrayDraft() {
    const value = [{ a: 1 }, { a: 1 }]
    const save = vi.fn<() => void>()
    mount(() => <JsonTree value={value} onEdit={save} />)
    button('Edit').click()
    container.querySelector('textarea')!.value = '9'
    return { value, save }
  }

  it('rejects a shifted row with an equal field', () => {
    const { value, save } = startArrayDraft()
    value.shift()
    button('Save').click()
    expect(save).not.toHaveBeenCalled()
  })

  it('rejects a changed scalar in a plain array', () => {
    const { value, save } = startArrayDraft()
    value[0]!.a = 3
    button('Save').click()
    expect(save).not.toHaveBeenCalled()
  })

  it('allows a scalar edit after a sibling changes', () => {
    const { value, save } = startArrayDraft()
    value[1]!.a = 3
    button('Save').click()
    expect(save).toHaveBeenCalledWith([0, 'a'], 9)
  })

  it('rejects JSON numbers that overflow during parsing', () => {
    const save = vi.fn<() => void>()
    mount(() => <JsonTree value={[1]} onBulkEdit={save} />)
    button('Bulk edit').click()
    container.querySelector('textarea')!.value = '[1e999]'
    button('Save').click()
    expect(save).not.toHaveBeenCalled()
    expect(container.querySelector('[role=alert]')).not.toBeNull()
  })

  it('keeps child pages and edits through parent paging and sibling updates', () => {
    const [value, update] = createStore({ child: { a: 1, b: 2 }, other: 3 })
    mount(() => (
      <JsonTree value={value} pageSize={1} onEdit={vi.fn<() => void>()} />
    ))
    button('Show more').click()
    button('Edit').click()
    container.querySelector('textarea')!.value = '42'
    button('Show more').click()
    expect(container.textContent).toContain('"b"')
    update((s) => {
      s.other = 4
    })
    flush()
    expect(container.textContent).toContain('"b"')
    expect(container.querySelector('textarea')?.value).toBe('42')
  })

  it('skips accessors on collapsed and paged data and during copy', async () => {
    const read = vi.fn<() => never>(() => {
      throw new Error('unexpected read')
    })
    const value = {
      child: {
        get hidden() {
          return read()
        },
      },
      get later() {
        return read()
      },
    }
    const writeText = vi
      .fn<Clipboard['writeText']>()
      .mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })
    mount(() => (
      <JsonTree
        value={value}
        defaultExpansionDepth={0}
        pageSize={1}
        copyable
        onBulkEdit={vi.fn<() => void>()}
      />
    ))
    Array.from(
      container.querySelectorAll<HTMLButtonElement>('[data-copy-state]'),
    )
      .at(-1)!
      .click()
    await Promise.resolve()
    expect(read).not.toHaveBeenCalled()
    expect(container.textContent).not.toContain('Bulk edit')
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('child'))
  })

  it('does not offer lossy JSON edits', () => {
    const cycle: Record<string, unknown> = {}
    cycle.self = cycle
    const value = [
      undefined,
      () => 1,
      new Date(),
      1n,
      new Map(),
      Infinity,
      NaN,
      cycle,
    ].map((item) => ({ item }))
    mount(() => (
      <JsonTree
        value={value}
        onBulkEdit={vi.fn<() => void>()}
        onEdit={vi.fn<() => void>()}
      />
    ))
    expect(container.textContent).not.toMatch(/Bulk edit|Edit/)
  })

  it('uses native map and set contents for display and copy', async () => {
    class CustomMap extends Map<string, number> {}
    class CustomSet extends Set<string> {}
    const map = new CustomMap([['actual', 1]])
    const set = new CustomSet(['member'])
    const override = vi.fn<() => never>(() => {
      throw new Error('unsafe iterator')
    })
    Object.defineProperty(CustomMap.prototype, Symbol.iterator, {
      value: override,
    })
    Object.defineProperty(CustomSet.prototype, Symbol.iterator, {
      value: override,
    })
    const writeText = vi
      .fn<Clipboard['writeText']>()
      .mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })
    mount(() => <JsonTree value={{ map, set }} copyable pageSize={1} />)
    expect(container.textContent).toContain('actual')
    button('Show more').click()
    expect(container.textContent).toContain('member')
    Array.from(
      container.querySelectorAll<HTMLButtonElement>('[data-copy-state]'),
    )
      .at(-1)!
      .click()
    await Promise.resolve()
    expect(writeText).toHaveBeenCalledWith(
      expect.stringMatching(/actual[\s\S]*member/),
    )
    expect(override).not.toHaveBeenCalled()
  })

  it('never invokes function values or toJSON when copying', async () => {
    const fn = vi.fn<() => void>(),
      writeText = vi.fn<Clipboard['writeText']>().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })
    mount(() => <JsonTree value={{ fn, toJSON: fn }} search="fn" copyable />)
    Array.from(
      container.querySelectorAll<HTMLButtonElement>('[data-copy-state]'),
    )
      .at(-1)!
      .click()
    await Promise.resolve()
    flush()
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('"toJSON"'))
    expect(fn).not.toHaveBeenCalled()
  })

  it('reports an unavailable clipboard', () => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: undefined,
    })
    mount(() => <CopyButton value={1} />)
    const copy = container.querySelector('button')!
    copy.click()
    expect(copy).toHaveAttribute('data-copy-state', 'ErrorCopy')
  })

  it('reports a throwing serializer without writing', () => {
    const serialize = vi.fn<() => never>(() => {
      throw new Error('invalid')
    })
    const writeText = vi.fn<Clipboard['writeText']>()
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })
    mount(() => <CopyButton value={1} serialize={serialize} />)
    const copy = container.querySelector('button')!
    copy.click()
    expect(serialize).toHaveBeenCalledWith(1)
    expect(copy).toHaveAttribute('data-copy-state', 'ErrorCopy')
    expect(writeText).not.toHaveBeenCalled()
  })

  it.each([Symbol.iterator, Symbol.asyncIterator])(
    'rejects nested %s getters without invoking them',
    (symbol) => {
      const get = vi.fn<() => unknown>(() => () => [42].values())
      const child = Object.defineProperty({}, symbol, { get })
      const writeText = vi.fn<Clipboard['writeText']>()
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText },
      })
      mount(() => <CopyButton value={{ child }} />)
      const copy = container.querySelector('button')!
      copy.click()
      expect(get).not.toHaveBeenCalled()
      expect(writeText).not.toHaveBeenCalled()
      expect(copy).toHaveAttribute('data-copy-state', 'ErrorCopy')
    },
  )

  it.each([Symbol.iterator, Symbol.asyncIterator])(
    'rejects callable %s values directly and inside records',
    (symbol) => {
      const child = Object.assign(() => 42, { [symbol]: () => [1].values() })
      const writeText = vi.fn<Clipboard['writeText']>()
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText },
      })
      mount(() => (
        <>
          <CopyButton value={child} />
          <CopyButton value={{ child }} />
        </>
      ))
      for (const copy of container.querySelectorAll('button')) {
        copy.click()
        expect(copy).toHaveAttribute('data-copy-state', 'ErrorCopy')
      }
      expect(writeText).not.toHaveBeenCalled()
    },
  )

  it('copies plain records with disabled iterator methods', async () => {
    const value = {
      value: 42,
      [Symbol.iterator]: undefined,
      [Symbol.asyncIterator]: null,
    }
    const writeText = vi
      .fn<Clipboard['writeText']>()
      .mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })
    mount(() => <CopyButton value={value} />)
    const copy = container.querySelector('button')!
    copy.click()
    await Promise.resolve()
    flush()
    expect(writeText).toHaveBeenCalledWith(
      JSON.stringify({ value: 42 }, null, 2),
    )
    expect(copy).toHaveAttribute('data-copy-state', 'SuccessCopy')
  })

  it('rejects nested generators without consuming them', () => {
    function* items() {
      yield 'first'
    }
    const value = items()
    const writeText = vi.fn<Clipboard['writeText']>()
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })
    mount(() => <CopyButton value={{ value }} />)
    const copy = container.querySelector('button')!
    copy.click()
    expect(writeText).not.toHaveBeenCalled()
    expect(copy).toHaveAttribute('data-copy-state', 'ErrorCopy')
    expect(value.next().value).toBe('first')
  })

  it('allows a custom serializer to copy an iterable without reading it', async () => {
    const factory = vi.fn<() => Iterator<number>>(() => [1].values())
    const value = { [Symbol.iterator]: factory }
    const serialize = vi.fn<(item: unknown) => string>(() => 'custom')
    const writeText = vi
      .fn<Clipboard['writeText']>()
      .mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })
    mount(() => <CopyButton value={value} serialize={serialize} />)
    const copy = container.querySelector('button')!
    copy.click()
    await Promise.resolve()
    flush()
    expect(serialize.mock.calls[0]?.[0]).toBe(value)
    expect(writeText).toHaveBeenCalledWith('custom')
    expect(copy).toHaveAttribute('data-copy-state', 'SuccessCopy')
    expect(factory).not.toHaveBeenCalled()
  })

  it('clears feedback while a second copy waits', async () => {
    const writeText = vi
      .fn<Clipboard['writeText']>()
      .mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })
    mount(() => <CopyButton value={1} />)
    const copy = container.querySelector('button')!
    copy.click()
    await Promise.resolve()
    flush()
    expect(copy).toHaveAttribute('data-copy-state', 'SuccessCopy')
    copy.click()
    expect(copy).toHaveAttribute('data-copy-state', 'NoCopy')
    expect(container.querySelector('[role="status"]')?.textContent).toBe('')
    await Promise.resolve()
    flush()
    expect(copy).toHaveAttribute('data-copy-state', 'SuccessCopy')
  })

  it('copies plain text and clears the feedback timer on disposal', async () => {
    vi.useFakeTimers()
    try {
      const writeText = vi
        .fn<Clipboard['writeText']>()
        .mockResolvedValue(undefined)
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText },
      })
      mount(() => <CopyButton value="text" serialize={String} />)
      const count = vi.getTimerCount()
      container.querySelector('button')!.click()
      await Promise.resolve()
      flush()
      expect(writeText).toHaveBeenCalledWith('text')
      expect(vi.getTimerCount()).toBe(count + 1)
      dispose()
      dispose = () => {}
      expect(vi.getTimerCount()).toBe(count)
    } finally {
      vi.useRealTimers()
    }
  })

  it.each(['light', 'dark'] as const)(
    'operates %s expanders from focus with Enter and Space',
    (theme) => {
      const el = renderTree({ nested: { value: 1 } }, { theme })
      const expander = el.querySelector<HTMLElement>('[aria-expanded]')!
      expect(expander).toHaveAttribute('role', 'button')
      expect(expander.tabIndex).toBe(0)
      expect(expander).toHaveAccessibleName()
      expect(expander).not.toHaveAttribute('data-tsd-selected')
      expander.focus()
      expect(expander).toHaveFocus()
      expander.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
      )
      expect(expander).toHaveAttribute('aria-expanded', 'false')
      expander.dispatchEvent(
        new KeyboardEvent('keydown', { key: ' ', bubbles: true }),
      )
      expect(expander).toHaveAttribute('aria-expanded', 'true')
    },
  )

  it.each(['light', 'dark'] as const)(
    'uses %s semantic current-color copy success and error states',
    async (theme) => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      const writeText = vi
        .fn<Clipboard['writeText']>()
        .mockResolvedValue(undefined)
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText },
      })
      const el = renderTree({ value: 1 }, { copyable: true, theme })
      const copy = el.querySelector<HTMLButtonElement>(
        'button[title="Copy object to clipboard"]',
      )!
      copy.click()
      await Promise.resolve()
      // The clipboard promise settles after the click's flush.
      flush()
      expect(copy).toHaveAttribute('data-copy-state', 'SuccessCopy')
      expect(copy.querySelector('path')?.getAttribute('stroke')).toBe(
        'currentColor',
      )

      writeText.mockRejectedValueOnce(new Error('copy failed'))
      const second = el.querySelectorAll<HTMLButtonElement>(
        'button[title="Copy object to clipboard"]',
      )[1]!
      second.click()
      await Promise.resolve()
      // The clipboard promise settles after the click's flush.
      flush()
      expect(second).toHaveAttribute('data-copy-state', 'ErrorCopy')
      expect(second.querySelector('path')?.getAttribute('stroke')).toBe(
        'currentColor',
      )
    },
  )

  describe('string', () => {
    it('renders a string value wrapped in quotes', () => {
      const el = renderTree('hello world')
      expect(el.textContent).toContain('"hello world"')
    })

    it('renders an empty string as ""', () => {
      const el = renderTree('')
      expect(el.textContent).toContain('""')
    })

    it('renders a string with special characters', () => {
      const el = renderTree('foo & <bar>')
      expect(el.textContent).toContain('foo & <bar>')
    })
  })

  describe('number', () => {
    it('renders a positive integer', () => {
      const el = renderTree(42)
      expect(el.textContent).toContain('42')
    })

    it('renders a negative number', () => {
      const el = renderTree(-7.5)
      expect(el.textContent).toContain('-7.5')
    })

    it('renders zero', () => {
      const el = renderTree(0)
      expect(el.textContent).toContain('0')
    })

    it('renders NaN as "NaN"', () => {
      const el = renderTree(NaN)
      expect(el.textContent).toContain('NaN')
    })
  })

  describe('boolean', () => {
    it('renders true as the string "true"', () => {
      const el = renderTree(true)
      expect(el.textContent).toContain('true')
    })

    it('renders false as the string "false"', () => {
      const el = renderTree(false)
      expect(el.textContent).toContain('false')
    })
  })

  describe('null', () => {
    it('renders null as the string "null"', () => {
      const el = renderTree(null)
      expect(el.textContent).toContain('null')
    })
  })

  describe('undefined', () => {
    it('renders undefined as the string "undefined"', () => {
      const el = renderTree(undefined)
      expect(el.textContent).toContain('undefined')
    })
  })

  describe('function', () => {
    it('renders a named function as its string representation', () => {
      function myFunc() {
        return 1
      }
      const el = renderTree(myFunc)
      expect(el.textContent).toContain('myFunc')
    })

    it('renders an arrow function as its string representation', () => {
      const arrow = () => 'result'
      const el = renderTree(arrow)
      expect(el.textContent).toContain('=>')
    })
  })

  describe('array', () => {
    it('renders an empty array as []', () => {
      const el = renderTree([])
      expect(el.textContent).toContain('[]')
    })

    it('renders an expanded array with its items visible', () => {
      const el = renderTree([1, 2, 3])
      expect(el.textContent).toContain('[')
      expect(el.textContent).toContain(']')
      expect(el.textContent).toContain('1')
      expect(el.textContent).toContain('2')
      expect(el.textContent).toContain('3')
    })

    it('renders an array of strings with quoted values', () => {
      const el = renderTree(['alpha', 'beta'])
      expect(el.textContent).toContain('"alpha"')
      expect(el.textContent).toContain('"beta"')
    })

    it('shows item count when array is nested inside an object', () => {
      const el = renderTree({ list: [1, 2, 3] })
      expect(el.textContent).toContain('3 items')
    })

    it('renders a mixed-type array', () => {
      const el = renderTree([1, 'two', true, null])
      expect(el.textContent).toContain('1')
      expect(el.textContent).toContain('"two"')
      expect(el.textContent).toContain('true')
      expect(el.textContent).toContain('null')
    })
  })

  describe('object', () => {
    it('renders an empty object as {}', () => {
      const el = renderTree({})
      expect(el.textContent).toContain('{}')
    })

    it('renders object keys and their values', () => {
      const el = renderTree({ name: 'Alice', age: 30 })
      expect(el.textContent).toContain('"name"')
      expect(el.textContent).toContain('"Alice"')
      expect(el.textContent).toContain('"age"')
      expect(el.textContent).toContain('30')
    })

    it('renders nested objects when within expansion depth', () => {
      const el = renderTree({ a: { b: 'deep' } }, { defaultExpansionDepth: 2 })
      expect(el.textContent).toContain('"a"')
      expect(el.textContent).toContain('"b"')
      expect(el.textContent).toContain('"deep"')
    })

    it('shows item count for nested objects', () => {
      const el = renderTree({ meta: { x: 1, y: 2 } })
      expect(el.textContent).toContain('2 items')
    })
  })

  describe('Date', () => {
    it('renders a Date with the default DDMMMYY format', () => {
      const date = new Date('2024-01-15T12:00:00Z')
      const el = renderTree(date)
      expect(el.textContent).toContain('Jan')
    })

    it('renders a Date with a custom dateFormat', () => {
      const date = new Date(2024, 5, 20)
      const el = renderTree(date, { config: { dateFormat: 'YYYY-MM-DD' } })
      expect(el.textContent).toContain('2024-06-20')
    })
  })

  describe('expansion depth', () => {
    it('opens only the root at depth zero', () => {
      const el = renderTree(['root', { key: 'hidden' }, ['nested']], {
        defaultExpansionDepth: 0,
      })
      expect(el.textContent).toContain('"root"')
      expect(el.textContent).not.toContain('"hidden"')
      expect(el.textContent).not.toContain('"nested"')
    })

    it('opens objects and arrays at depth one by default', () => {
      const el = renderTree({
        object: { key: 'visible', child: { key: 'hidden' } },
        array: ['first', ['nested']],
      })
      expect(el.textContent).toContain('"visible"')
      expect(el.textContent).toContain('"first"')
      expect(el.textContent).not.toContain('"hidden"')
      expect(el.textContent).not.toContain('"nested"')
    })

    it('collapses deeply nested objects beyond defaultExpansionDepth', () => {
      const el = renderTree(
        { a: { b: { c: 'deep' } } },
        { defaultExpansionDepth: 1 },
      )
      expect(el.textContent).not.toContain('"c"')
      expect(el.textContent).not.toContain('"deep"')
    })

    it('expands all levels within defaultExpansionDepth', () => {
      const el = renderTree({ a: { b: 'value' } }, { defaultExpansionDepth: 2 })
      expect(el.textContent).toContain('"value"')
    })

    it('collapses paths listed in collapsePaths', () => {
      const el = renderTree(
        { user: { name: 'Bob', address: { city: 'NY' } } },
        { defaultExpansionDepth: 3, collapsePaths: ['user.address'] as any },
      )
      expect(el.textContent).toContain('"name"')
      expect(el.textContent).not.toContain('"city"')
    })
  })

  describe('key rendering', () => {
    it('marks copy actions and syntax tokens for forced colors', () => {
      const el = renderTree(
        { name: 'Alice', age: 30, nested: { active: true } },
        { copyable: true },
      )
      expect(el.querySelectorAll('[data-tsd-control]').length).toBeGreaterThan(
        0,
      )
      const syntax = [...el.querySelectorAll('[data-tsd-syntax]')]
      expect(syntax.length).toBeGreaterThan(0)
      expect(syntax.every((node) => node.textContent.trim())).toBe(true)
      const selectedStates = [...el.querySelectorAll('[data-tsd-control]')].map(
        (node) => node.getAttribute('data-tsd-selected'),
      )
      expect(selectedStates.every((state) => state === null)).toBe(true)
    })

    it('renders quoted key names for primitive values', () => {
      const el = renderTree({ count: 5, label: 'test' })
      expect(el.textContent).toContain('"count"')
      expect(el.textContent).toContain('"label"')
    })

    it('renders array brackets around array values', () => {
      const el = renderTree([10, 20])
      const text = String(el.textContent)
      expect(text.indexOf('[')).toBeLessThan(text.indexOf('10'))
      expect(text.indexOf('10')).toBeLessThan(text.indexOf(']'))
    })
  })

  it('does not warn about untracked reads', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    renderTree({ a: { b: 1 } }, { defaultExpansionDepth: 2 })
    expect(warn).not.toHaveBeenCalled()
  })

  describe('live values', () => {
    it('follows a store whose array and keys change in place', () => {
      const [state, setState] = createStore<{
        items: Array<number>
        meta: Record<string, number>
      }>({ items: [], meta: {} })
      const el = renderTree(state, { defaultExpansionDepth: 2 })
      expect(el.textContent).toContain('"items": []')
      expect(el.textContent).toContain('"meta": {}')

      setState((s) => {
        s.items.push(7)
        s.meta.added = 3
      })
      flush()
      expect(el.textContent).toContain('"items": 1 items')
      expect(el.textContent).toContain('7')
      expect(el.textContent).toContain('"meta": 1 items')
      expect(el.textContent).toContain('"added": 3')
    })
  })
})
