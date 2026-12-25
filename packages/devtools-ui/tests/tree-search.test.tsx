import { render } from '@solidjs/web'
import { createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ThemeContextProvider } from '../src/components/theme'
import { JsonTree } from '../src/components/tree'
import type { JSX } from '@solidjs/web'

const host = document.createElement('div')
let dispose: () => void
function mount(view: () => JSX.Element) {
  dispose = render(
    () => <ThemeContextProvider theme="light">{view()}</ThemeContextProvider>,
    host,
  )
}

describe('Tree search', () => {
  afterEach(() => dispose())

  function buttons(name = 'Continue search') {
    return [...host.querySelectorAll('button')].filter(
      (b) => b.textContent === name,
    )
  }
  function shared(depth: number, leaf: unknown) {
    let value = leaf
    for (let i = 0; i < depth; i++) value = { left: value, right: value }
    return value
  }

  function mountChain(depth: number) {
    let value: unknown = 'needle'
    for (let i = 0; i < depth; i++) value = { child: value }
    mount(() => <JsonTree value={value} search="needle" />)
  }

  it('resets the search page when the size changes and reuses buffered values', () => {
    let reads = 0
    function* items() {
      while (reads < 10) yield 'needle' + ++reads
    }
    const value = items()
    const [size, setSize] = createSignal(1)
    mount(() => <JsonTree value={value} pageSize={size()} search="needle" />)
    expect(reads).toBe(2)
    buttons('Show more')[0]!.click()
    flush()
    setSize(1.5)
    flush()
    expect(host.querySelectorAll('mark')).toHaveLength(2)
    expect(reads).toBe(3)
    setSize(3)
    flush()
    expect(host.querySelectorAll('mark')).toHaveLength(3)
    expect(reads).toBe(4)
    setSize(1)
    flush()
    expect(host.querySelectorAll('mark')).toHaveLength(1)
    buttons('Show more')[0]!.click()
    expect(host.textContent).toContain('needle2')
    expect(reads).toBe(4)
  })

  it('renders a match at the end of the first batch', async () => {
    mountChain(200)
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(host.querySelector('mark')?.textContent).toBe('needle')
    expect(buttons()).toHaveLength(0)
  })

  it('renders a deep match after continuing the search', async () => {
    mountChain(201)
    expect(host.querySelector('mark')).toBeNull()
    // The second batch reveals 200 ancestors. The third reveals the leaf.
    buttons()[0]!.click()
    flush()
    buttons()[0]!.click()
    flush()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(host.querySelector('mark')?.textContent).toBe('needle')
    expect(buttons()).toHaveLength(0)
  })

  it('rejects a bulk edit when search hides an accessor', () => {
    let reads = 0
    const value = {
      label: 'needle',
      get hidden() {
        return ++reads
      },
    }
    mount(() => (
      <JsonTree value={value} search="needle" onBulkEdit={() => {}} />
    ))
    buttons('Bulk edit')[0]!.click()
    flush()
    expect(host.querySelector('textarea')).toBeNull()
    expect(reads).toBe(0)
  })

  it('does not snapshot shared collections while searching', () => {
    let reads = 0
    const leaf = new Proxy(['needle'], {
      get(target, key, receiver) {
        if (key === '0') reads++
        return Reflect.get(target, key, receiver)
      },
    })
    mount(() => (
      <JsonTree value={shared(8, leaf)} search="needle" onBulkEdit={() => {}} />
    ))
    expect(reads).toBe(host.querySelectorAll('mark').length)
    expect(buttons()).toHaveLength(1)
  })

  it('reuses complete misses while checking each alias label', () => {
    let reads = 0
    const leaf = new Proxy(
      { value: 1 },
      {
        ownKeys(target) {
          reads++
          return Reflect.ownKeys(target)
        },
      },
    )
    const branch = shared(10, leaf)
    mount(() => (
      <JsonTree value={{ first: branch, needle: branch }} search="needle" />
    ))
    expect(reads).toBe(1)
    expect(host.querySelector('mark')?.textContent).toBe('needle')
    expect(buttons()).toHaveLength(0)
  })

  it('bounds automatic expansion and keeps earlier matches', () => {
    mount(() => <JsonTree value={shared(8, 'needle')} search="needle" />)
    const count = host.querySelectorAll('mark').length
    expect(count).toBeGreaterThan(0)
    expect(count).toBeLessThan(256)
    expect(buttons()).toHaveLength(1)
    buttons()[0]!.click()
    flush()
    expect(host.querySelectorAll('mark').length).toBeGreaterThan(count)
  })

  it.each(['', 'needle'])(
    'resumes a path filter with search "%s" and stops at cycles',
    (search) => {
      const leaf: Record<string, unknown> = { value: 'needle' }
      leaf.loop = leaf
      const paths: Array<string> = []
      mount(() => (
        <JsonTree
          value={shared(7, leaf)}
          search={search}
          defaultExpansionDepth={10}
          filter={(node) => {
            paths.push(node.path.join('.'))
            return node.path[0] === 'right' && node.value === 'needle'
          }}
        />
      ))
      expect(paths).toHaveLength(200)
      expect(host.textContent).not.toContain('needle')
      for (let i = 0; i < 2; i++) {
        buttons()[0]!.click()
        flush()
      }
      expect(buttons()).toHaveLength(0)
      expect(paths).toHaveLength(510)
      expect(new Set(paths).size).toBe(paths.length)
      expect(host.textContent.match(/needle/g)).toHaveLength(64)
    },
  )

  it('reads wide arrays in batches and keeps an open editor', () => {
    let reads = 0
    const value = new Proxy(
      Array.from({ length: 201 }, (_, i) => i),
      {
        get(target, key, receiver) {
          if (typeof key === 'string' && /^\d+$/.test(key)) reads++
          return Reflect.get(target, key, receiver)
        },
      },
    )
    mount(() => (
      <JsonTree
        value={value}
        search="0"
        pageSize={1}
        onEdit={() => {}}
        onBulkEdit={() => {}}
      />
    ))
    expect(reads).toBe(200)
    buttons('Edit')[0]!.click()
    flush()
    const editor = host.querySelector('textarea')!
    editor.value = '42'
    buttons()[0]!.click()
    flush()
    expect(host.querySelector('textarea')).toBe(editor)
    expect(editor.value).toBe('42')
    expect(buttons()).toHaveLength(0)
  })

  it('tracks filter dependencies first read in a later batch', () => {
    const [enabled, setEnabled] = createSignal(true)
    const value = Array.from({ length: 201 }, (_, i) => i)
    mount(() => (
      <JsonTree
        value={value}
        filter={(node) => node.key === 200 && enabled()}
      />
    ))
    buttons()[0]!.click()
    flush()
    expect(host.textContent).toContain('200')
    setEnabled(false)
    flush()
    expect(host.textContent).not.toContain('200')
    expect(buttons()).toHaveLength(1)
  })

  it('resets the cursor for new queries and values and pages matching rows', () => {
    const [query, setQuery] = createSignal('missing')
    const [value, setValue] = createSignal(
      Array.from({ length: 401 }, (_, i) => 'item' + i),
    )
    mount(() => <JsonTree value={value()} search={query()} pageSize={1} />)
    buttons()[0]!.click()
    flush()
    setQuery('item')
    flush()
    expect(host.textContent).toContain('item0')
    buttons('Show more')[0]!.click()
    flush()
    expect(host.textContent).toContain('item1')
    setValue(['itemX'])
    flush()
    expect(host.textContent).toContain('itemX')
    expect(buttons()).toHaveLength(0)
  })

  it('bounds large pages and resumes filtering at the next item', () => {
    let reads = 0
    const seen: Array<unknown> = []
    function* items() {
      for (let i = 0; i < 405; i++) {
        reads++
        yield 'item' + i
      }
    }
    const value = items()
    mount(() => (
      <JsonTree
        value={value}
        pageSize={10000}
        filter={(node) => {
          seen.push(node.value)
          return node.value === 'item0' || node.value === 'item404'
        }}
      />
    ))
    expect(reads).toBe(200)
    expect(host.textContent).toContain('item0')
    buttons()[0]!.click()
    flush()
    expect(reads).toBe(400)
    buttons()[0]!.click()
    flush()
    expect(seen).toStrictEqual(
      Array.from({ length: 405 }, (_, i) => 'item' + i),
    )
    expect(host.textContent).toContain('item404')
    expect(buttons()).toHaveLength(0)
  })

  it('shares one read budget across nested iterators and their completion calls', () => {
    let reads = 0
    function chain(depth: number): Iterable<unknown> {
      return {
        [Symbol.iterator]() {
          let done = false
          return {
            next() {
              reads++
              if (done) return { done: true, value: undefined }
              done = true
              return { done: false, value: depth ? chain(depth - 1) : 'end' }
            },
          }
        },
      }
    }
    const value = chain(200)
    mount(() => <JsonTree value={value} search="missing" />)
    expect(reads).toBe(200)
    buttons()[0]!.click()
    flush()
    expect(reads).toBe(400)
    buttons()[0]!.click()
    flush()
    expect(reads).toBe(402)
    expect(buttons()).toHaveLength(0)
  })

  it('pages past a batch boundary without repeating the first filters', () => {
    const seen: Array<unknown> = []
    const value = Array.from({ length: 202 }, (_, i) => 'item' + i).values()
    mount(() => (
      <JsonTree
        value={value}
        pageSize={200}
        filter={(node) => {
          seen.push(node.key)
          return node.key === 201
        }}
      />
    ))
    expect(buttons('Show more')).toHaveLength(0)
    buttons()[0]!.click()
    flush()
    expect(buttons()).toHaveLength(0)
    buttons('Show more')[0]!.click()
    flush()
    expect(host.textContent).toContain('item201')
    expect(seen).toStrictEqual(Array.from({ length: 202 }, (_, i) => i))
    expect(buttons('Show more')).toHaveLength(0)
  })

  it.each([199, 200, 400, 599])(
    'borrows a generator after skipping %i entries',
    async (length) => {
      function* items() {
        yield 'needle-first'
        yield 'needle-second'
        yield 'needle-third'
        yield 'needle-fourth'
      }
      const iterator = items()
      const close = vi.spyOn(iterator, 'return')
      const next = vi.spyOn(iterator, 'next')
      const [value, setValue] = createSignal<unknown>({
        [Symbol.iterator]: () => iterator,
      })
      mount(() => <JsonTree value={value()} search="needle" pageSize={1} />)
      expect(next).toHaveBeenCalledTimes(2)
      setValue([...Array.from({ length }, () => 'skip'), iterator])
      flush()
      await Promise.resolve()
      expect(next).toHaveBeenCalledTimes(2)
      expect(close).not.toHaveBeenCalled()
      for (let i = 0; i < Math.floor((length + 1) / 200); i++) {
        buttons()[0]!.click()
        flush()
        await Promise.resolve()
        expect(close).not.toHaveBeenCalled()
      }
      expect(host.textContent).toContain('needle-first')
      buttons('Show more')[0]!.click()
      flush()
      expect(host.textContent).toContain('needle-second')
      buttons('Show more')[0]!.click()
      flush()
      expect(host.textContent).toContain('needle-third')
      setValue(null)
      flush()
      await Promise.resolve()
      expect(close).not.toHaveBeenCalled()
    },
  )

  async function mountPausedSearch() {
    function* items() {
      yield 'one'
      yield 'two'
      yield 'three'
    }
    const first = items()
    const second = items()
    const closeFirst = vi.spyOn(first, 'return')
    const closeSecond = vi.spyOn(second, 'return')
    const [value, setValue] = createSignal<unknown>({
      [Symbol.iterator]: () => first,
    })
    mount(() => <JsonTree value={value()} search="needle" pageSize={1} />)
    const skips = Array.from({ length: 201 }, () => 'skip')
    setValue([{ [Symbol.iterator]: () => second }, ...skips])
    flush()
    await Promise.resolve()
    expect(closeFirst).not.toHaveBeenCalled()
    return { closeFirst, closeSecond, setValue, second, skips }
  }

  it('releases unclaimed generators when search completes', async () => {
    const { closeFirst, closeSecond } = await mountPausedSearch()
    buttons()[0]!.click()
    flush()
    await Promise.resolve()
    expect(closeFirst).toHaveBeenCalledTimes(1)
    expect(closeSecond).not.toHaveBeenCalled()
  })

  it('releases deferred and active generators on cancellation', async () => {
    const { closeFirst, closeSecond, setValue } = await mountPausedSearch()
    setValue(null)
    flush()
    await Promise.resolve()
    expect(closeFirst).toHaveBeenCalledTimes(1)
    expect(closeSecond).toHaveBeenCalledTimes(1)
  })

  it('closes deferred and active generators synchronously on disposal', async () => {
    const { closeFirst, closeSecond } = await mountPausedSearch()
    dispose()
    expect(closeFirst).toHaveBeenCalledTimes(1)
    expect(closeSecond).toHaveBeenCalledTimes(1)
  })

  it('keeps deferred generators separate across paused searches', async () => {
    const { closeFirst, closeSecond, setValue, skips, second } =
      await mountPausedSearch()
    setValue([...skips, second])
    flush()
    await Promise.resolve()
    expect(closeFirst).toHaveBeenCalledTimes(1)
    expect(closeSecond).not.toHaveBeenCalled()
    buttons()[0]!.click()
    flush()
    await Promise.resolve()
    expect(closeSecond).not.toHaveBeenCalled()
  })

  it('keeps a paused sibling search when the user opens another page', () => {
    const value = {
      items: ['first', 'second', 'needle-page'].values(),
      sibling: [...Array.from({ length: 405 }, () => 'skip'), 'needle-end'],
    }
    mount(() => <JsonTree value={value} pageSize={2} search="needle" />)
    expect(buttons()).toHaveLength(1)
    buttons('Show more')[0]!.click()
    flush()
    expect(host.textContent).toContain('needle-page')
    buttons()[0]!.click()
    flush()
    expect(host.textContent).toContain('needle-end')
    expect(buttons()).toHaveLength(0)
  })
})
