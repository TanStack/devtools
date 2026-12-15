import { render } from '@solidjs/web'
import { createEffect, createSignal, createStore, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ThemeContextProvider } from '../src/components/theme'
import { JsonTree } from '../src/components/tree'
import type { JSX } from '@solidjs/web'

describe('JsonTree edits', () => {
  const container = document.createElement('div')
  let dispose: () => void

  function mount(view: () => JSX.Element) {
    document.body.append(container)
    dispose = render(
      () => <ThemeContextProvider theme="light">{view()}</ThemeContextProvider>,
      container,
    )
  }

  afterEach(() => {
    dispose()
    container.remove()
  })

  function button(name: string) {
    const target = [...container.querySelectorAll('button')].find(
      (el) => el.textContent === name,
    )
    if (!target) throw new Error('Missing button ' + name)
    return target
  }

  function start(input: string, action = 'Edit') {
    const trigger = button(action)
    trigger.click()
    container.querySelector('textarea')!.value = input
    return trigger
  }

  it.each(['Edit', 'Bulk edit'])(
    'rejects a staged key change before %s',
    (action) => {
      const [key, setKey] = createSignal(1)
      const save = vi.fn<() => void>()
      const value = { age: 1 }
      mount(() => (
        <JsonTree
          value={value}
          editKey={key()}
          onEdit={save}
          onBulkEdit={save}
        />
      ))
      start('2', action)
      setKey(2)
      button('Save').click()
      expect(save).not.toHaveBeenCalled()
      expect(container.querySelector('textarea')).toBeNull()
    },
  )

  it.each(['Edit', 'Bulk edit'])(
    'checks the root after the last %s read',
    (action) => {
      const save = vi.fn<() => void>()
      let submitting = false
      let replace = false
      const host = {
        value: new Proxy(
          { age: 1 },
          {
            get(target, key) {
              if (replace && key === 'age') host.value = { age: 1 }
              return Reflect.get(target, key)
            },
          },
        ),
      }
      mount(() => (
        <JsonTree
          value={host.value}
          onEdit={save}
          onBulkEdit={save}
          canEdit={() => {
            replace = submitting
            return true
          }}
        />
      ))
      start('2', action)
      submitting = true
      button('Save').click()
      expect(save).not.toHaveBeenCalled()
    },
  )

  it.each(['Edit', 'Bulk edit'])(
    'stops %s when permission checks change the key or remove the tree',
    (action) => {
      const [key, setKey] = createSignal(1)
      const [visible, setVisible] = createSignal(true)
      const save = vi.fn<() => void>()
      const value = { age: 1 }
      let invalidate: (() => void) | undefined
      mount(() => (
        <>
          {visible() && (
            <JsonTree
              value={value}
              editKey={key()}
              onEdit={save}
              onBulkEdit={save}
              canEdit={() => {
                const change = invalidate
                invalidate = undefined
                change?.()
                return true
              }}
            />
          )}
        </>
      ))
      for (const change of [() => setKey(2), () => setVisible(false)]) {
        start('2', action)
        invalidate = change
        button('Save').click()
        expect(save).not.toHaveBeenCalled()
        expect(container.querySelector('textarea')).toBeNull()
      }
    },
  )

  it('rejects an equal leaf under a replaced named parent', () => {
    const value = { user: { age: 1 } }
    const save = vi.fn<() => void>()
    mount(() => <JsonTree value={value} onEdit={save} />)
    start('2')
    value.user = { age: 1 }
    button('Save').click()
    expect(save).not.toHaveBeenCalled()
  })

  it('saves before host focus handlers can change the target', () => {
    const value = { age: 1 }
    const seen: Array<number> = []
    mount(() => <JsonTree value={value} onEdit={() => seen.push(value.age)} />)
    const trigger = start('2')
    trigger.onfocus = () => {
      value.age = 3
    }
    button('Save').click()
    expect(seen).toStrictEqual([1])
    expect(trigger).toHaveFocus()
    expect(container.querySelector('textarea')).toBeNull()
  })

  describe.each(['Edit', 'Bulk edit'])('%s focus after save', (action) => {
    it.each(['directly', 'in an effect'])(
      'skips the trigger when the host removes the tree %s',
      (timing) => {
        const [visible, setVisible] = createSignal(true)
        const [saved, setSaved] = createSignal(false)
        const value = { age: 1 }
        function save() {
          if (timing === 'directly') setVisible(false)
          else setSaved(true)
        }
        mount(() => {
          createEffect(saved, (done) => {
            if (done) setVisible(false)
          })
          return (
            <>
              {visible() && (
                <JsonTree value={value} onEdit={save} onBulkEdit={save} />
              )}
            </>
          )
        })
        const trigger = start('2', action)
        const focus = vi.spyOn(trigger, 'focus')
        button('Save').click()
        flush()
        expect(trigger.isConnected).toBe(false)
        expect(focus).not.toHaveBeenCalled()
      },
    )

    it('returns focus to the original trigger', () => {
      const save = vi.fn<() => void>()
      mount(() => (
        <JsonTree value={{ age: 1 }} onEdit={save} onBulkEdit={save} />
      ))
      const trigger = start('2', action)
      container.querySelector('textarea')!.focus()
      button('Save').click()
      expect(trigger).toHaveFocus()
    })

    it('keeps focus where the host moved it', () => {
      const save = () => button('Host').focus()
      mount(() => (
        <>
          <button>Host</button>
          <JsonTree value={{ age: 1 }} onEdit={save} onBulkEdit={save} />
        </>
      ))
      start('2', action)
      button('Save').click()
      expect(button('Host')).toHaveFocus()
    })

    it('leaves a replacement draft open without focusing the trigger', () => {
      const save = () => button(action).click()
      mount(() => (
        <JsonTree value={{ age: 1 }} onEdit={save} onBulkEdit={save} />
      ))
      const trigger = start('2', action)
      const focus = vi.spyOn(trigger, 'focus')
      button('Save').click()
      expect(container.querySelector('textarea')).toBeInTheDocument()
      expect(focus).not.toHaveBeenCalled()
    })
  })

  it('skips focus when the host removes the tree on save', () => {
    mount(() => (
      <JsonTree value={{ age: 1 }} onEdit={() => container.remove()} />
    ))
    const trigger = start('2')
    const focus = vi.spyOn(trigger, 'focus')
    button('Save').click()
    expect(focus).not.toHaveBeenCalled()
    expect(container.querySelector('textarea')).toBeNull()
  })

  it.each(['permission', 'callback', 'root', 'cancel'])(
    'rejects a draft changed during %s lookup',
    (step) => {
      const host = { value: { age: 1 } }
      const save = vi.fn<() => void>()
      let submitting = false
      const options = {
        get onEdit() {
          if (submitting && step === 'callback') host.value.age = 3
          return save
        },
        canEdit() {
          if (submitting) {
            if (step === 'permission') host.value.age = 3
            if (step === 'root') host.value = { age: 1 }
            if (step === 'cancel') button('Cancel').click()
          }
          return true
        },
      }
      mount(() => <JsonTree value={host.value} {...options} />)
      start('2')
      submitting = true
      button('Save').click()
      expect(save).not.toHaveBeenCalled()
      expect(container.querySelector('textarea')).toBeNull()
    },
  )

  it.each(['Edit', 'Bulk edit'])(
    'respects permission revoked during the first %s read',
    (action) => {
      const [permitted, setPermitted] = createSignal(true)
      const save = vi.fn<() => void>()
      let submitting = false
      const value = new Proxy(
        { age: 1 },
        {
          get(target, key) {
            if (submitting && key === 'age') setPermitted(false)
            return Reflect.get(target, key)
          },
        },
      )
      mount(() => (
        <JsonTree
          value={value}
          onEdit={save}
          onBulkEdit={save}
          canEdit={permitted}
        />
      ))
      start('2', action)
      submitting = true
      button('Save').click()
      expect(permitted()).toBe(false)
      expect(save).not.toHaveBeenCalled()
    },
  )

  it.each(['Edit', 'Bulk edit'])(
    'honors cancellation during the first %s read',
    (action) => {
      const save = vi.fn<() => void>()
      let cancel = false
      const value = new Proxy(
        { age: 1 },
        {
          get(target, key) {
            if (key === 'age' && cancel) {
              cancel = false
              button('Cancel').click()
            }
            return Reflect.get(target, key)
          },
        },
      )
      mount(() => <JsonTree value={value} onEdit={save} onBulkEdit={save} />)
      start('2', action)
      cancel = true
      button('Save').click()
      expect(cancel).toBe(false)
      expect(save).not.toHaveBeenCalled()
      expect(container.querySelector('textarea')).toBeNull()
    },
  )

  it.each(['Edit', 'Bulk edit'])(
    'honors cancellation during the final %s read',
    (action) => {
      const save = vi.fn<() => void>()
      let submitting = false
      let cancelOnRead = false
      const value = new Proxy(
        { age: 1 },
        {
          get(target, key) {
            if (key === 'age' && cancelOnRead) {
              cancelOnRead = false
              button('Cancel').click()
            }
            return Reflect.get(target, key)
          },
        },
      )
      mount(() => (
        <JsonTree
          value={value}
          onEdit={save}
          onBulkEdit={save}
          canEdit={() => {
            cancelOnRead = submitting
            return true
          }}
        />
      ))
      start('2', action)
      submitting = true
      button('Save').click()
      expect(save).not.toHaveBeenCalled()
      expect(container.querySelector('textarea')).toBeNull()
    },
  )

  it.each(['Edit', 'Bulk edit'])(
    'closes %s before a staged effect fails',
    (action) => {
      const [saved, setSaved] = createSignal(false)
      const failure = new Error('host effect')
      const errors: Array<unknown> = []
      let open = true
      function save() {
        setSaved(true)
      }
      mount(() => {
        createEffect(
          () => {
            if (saved()) throw failure
          },
          {
            effect() {},
            error(error) {
              errors.push(error)
              open = !!container.querySelector('textarea')
            },
          },
        )
        return <JsonTree value={{ age: 1 }} onEdit={save} onBulkEdit={save} />
      })
      start('2', action)
      button('Save').click()
      flush()
      expect(errors).toStrictEqual([failure])
      expect(open).toBe(false)
      expect(container.querySelector('textarea')).toBeNull()
    },
  )

  it.each(['Edit', 'Bulk edit'])(
    'rejects a staged value change during %s validation',
    (action) => {
      const [changed, setChanged] = createSignal(false)
      const save = vi.fn<() => void>()
      const backing = { age: 1 }
      let submitting = false
      let armed = false
      const value = new Proxy(backing, {
        get(target, key) {
          const result = Reflect.get(target, key)
          if (armed && key === 'age') setChanged(true)
          return result
        },
      })
      mount(() => {
        createEffect(changed, (change) => {
          if (change) backing.age = 3
        })
        return (
          <JsonTree
            value={value}
            onEdit={save}
            onBulkEdit={save}
            canEdit={() => {
              armed = submitting
              return true
            }}
          />
        )
      })
      start('2', action)
      submitting = true
      button('Save').click()
      flush()
      expect(backing.age).toBe(3)
      expect(save).not.toHaveBeenCalled()
      expect(container.querySelector('textarea')).toBeNull()
    },
  )

  it('saves once when the callback clicks Save again', () => {
    let calls = 0
    function save() {
      calls++
      if (calls === 1)
        button('Save').dispatchEvent(new MouseEvent('click', { bubbles: true }))
    }
    mount(() => <JsonTree value={{ age: 1 }} onEdit={save} />)
    start('2')
    button('Save').click()
    expect(calls).toBe(1)
  })

  describe.each(['Edit', 'Bulk edit'])('%s final read', (action) => {
    it('accepts a callback getter that binds a fresh function', () => {
      const save = vi.fn<() => void>()
      const host = {
        get onEdit() {
          return save.bind(host)
        },
        get onBulkEdit() {
          return save.bind(host)
        },
      }
      const value = { age: 1 }
      mount(() => <JsonTree value={value} {...host} />)
      start('2', action)
      button('Save').click()
      expect(save).toHaveBeenCalledExactlyOnceWith(
        action === 'Edit' ? ['age'] : [],
        2,
      )
    })

    it('rejects an equal target under a new parent', () => {
      const save = vi.fn<() => void>()
      const [replaced, setReplaced] = createSignal(false)
      let reads = 0
      let submitting = false
      const record = new Proxy(
        { age: 1 },
        {
          get(target, key) {
            if (key === 'age' && submitting && ++reads === 3) setReplaced(true)
            return Reflect.get(target, key)
          },
        },
      )
      const original = { record }
      const replacement = { record }
      mount(() => (
        <JsonTree
          value={replaced() ? replacement : original}
          onEdit={save}
          onBulkEdit={save}
          canEdit={(node) => node.path.length > 0}
        />
      ))
      start('2', action)
      submitting = true
      button('Save').click()
      expect(replaced()).toBe(true)
      expect(save).not.toHaveBeenCalled()
    })

    it.each([
      'key',
      'revision',
      'store',
      'permission',
      'unmount',
      'callback',
      'cancel',
      'stable',
    ])('checks host state (%s)', (change) => {
      const [key, setKey] = createSignal(1)
      const [visible, setVisible] = createSignal(true)
      const [permitted, setPermitted] = createSignal(true)
      const [replaced, setReplaced] = createSignal(false)
      const [state, update] = createStore({ age: 1 })
      const backing = { age: 1 }
      const save = vi.fn<() => void>()
      const replacement = vi.fn<() => void>()
      let reads = 0
      let submitting = false
      const value = new Proxy(backing, {
        get(target, property) {
          if (property !== 'age') return Reflect.get(target, property)
          const age = change === 'store' ? state.age : target.age
          if (submitting && ++reads === 3) {
            if (change === 'key') setKey(2)
            if (change === 'revision') {
              target.age = 3
              setKey(2)
            }
            if (change === 'store')
              update((draft) => {
                draft.age = 3
              })
            if (change === 'permission') setPermitted(false)
            if (change === 'unmount') setVisible(false)
            if (change === 'callback') setReplaced(true)
            if (change === 'cancel') button('Cancel').click()
          }
          return age
        },
      })
      mount(() => (
        <>
          {visible() && (
            <JsonTree
              value={value}
              editKey={key()}
              canEdit={permitted}
              onEdit={replaced() ? replacement : save}
              onBulkEdit={replaced() ? replacement : save}
            />
          )}
        </>
      ))
      start('2', action)
      submitting = true
      button('Save').click()
      expect(reads).toBeGreaterThanOrEqual(3)
      expect(save).toHaveBeenCalledTimes(change === 'stable' ? 1 : 0)
      expect(replacement).not.toHaveBeenCalled()
      expect(container.querySelector('textarea')).toBeNull()
    })
  })

  it('keeps exact integer digits when a sibling changes', () => {
    const save = vi.fn<() => void>()
    const id = Number('1000000000000000128')
    mount(() => (
      <JsonTree
        value={{ ids: [id], age: 1 }}
        canEdit={(node) => !node.path.length}
        onBulkEdit={save}
      />
    ))
    button('Bulk edit').click()
    const field = container.querySelector('textarea')!
    expect(field.value).toContain('1000000000000000128')
    field.value = field.value.replace('"age": 1', '"age": 2')
    button('Save').click()
    expect(save).toHaveBeenCalledWith([], { ids: [id], age: 2 })
  })

  it.each([
    '9007199254740993',
    '-9007199254740993',
    '9007199254740993.0',
    '-9007199254740993.0',
    '90071992547409930e-1',
    '-90071992547409930E-1',
    '1e999999999999999999',
  ])('rejects rounded integer %s in scalar and nested edits', (token) => {
    const save = vi.fn<() => void>()
    mount(() => <JsonTree value={{ age: 1 }} onEdit={save} onBulkEdit={save} />)
    start(token)
    button('Save').click()
    expect(container.querySelector('[role=alert]')).not.toBeNull()
    button('Cancel').click()
    start('[{"n":' + token + '}]', 'Bulk edit')
    button('Save').click()
    expect(container.querySelector('[role=alert]')).not.toBeNull()
    expect(save).not.toHaveBeenCalled()
  })

  it('accepts exact integers, decimals and quoted digits after an escaped quote', () => {
    const save = vi.fn<() => void>()
    mount(() => <JsonTree value={[1]} onBulkEdit={save} />)
    start(
      String.raw`[9007199254740994.0,90071992547409940e-1,1.25,2e-3,"\"9007199254740993"]`,
      'Bulk edit',
    )
    button('Save').click()
    expect(save).toHaveBeenCalledWith(
      [],
      [9007199254740994, 9007199254740994, 1.25, 0.002, '"9007199254740993'],
    )
  })

  it('keeps tree action styles off custom controls', () => {
    mount(() => (
      <JsonTree
        value={{ a: 1, b: 2 }}
        pageSize={1}
        onEdit={vi.fn<() => void>()}
        renderValue={(node) =>
          node.value === 1 ? (
            <>
              <button type="button">Custom</button>
              <textarea aria-label="Custom" />
            </>
          ) : undefined
        }
      />
    ))
    expect(getComputedStyle(button('Custom')).cursor).not.toBe('pointer')
    const reference = document.createElement('textarea')
    container.append(reference)
    expect(
      getComputedStyle(container.querySelector('textarea')!).borderRadius,
    ).toBe(getComputedStyle(reference).borderRadius)
    reference.remove()
    expect(getComputedStyle(button('Show more')).cursor).toBe('pointer')
  })
})
