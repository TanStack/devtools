import { createRenderEffect, createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'
import { __mountComponent } from '../../src/solid/class-mount-impl'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'

function setup() {
  let created = 0
  const Panel = (props: TanStackDevtoolsPluginProps) => {
    created++
    const node = document.createElement('span')
    createRenderEffect(
      () => `${props.theme}:${props.devtoolsOpen}`,
      (text) => {
        node.textContent = text
      },
    )
    return node
  }
  const importFn = () => Promise.resolve({ default: Panel })
  return { importFn, created: () => created }
}

/** Waits for the panel chunk to load and Solid to apply the updates. */
async function settle() {
  await new Promise((resolve) => setTimeout(resolve))
  flush()
}

describe('__mountComponent', () => {
  it('should update the props of the rendered panel in place', async () => {
    const { importFn, created } = setup()
    const el = document.createElement('div')
    const { dispose, update } = __mountComponent(
      el,
      { theme: 'dark', devtoolsOpen: true },
      importFn,
    )
    await settle()
    expect(el.textContent).toBe('dark:true')

    expect(update({ theme: 'light', devtoolsOpen: false })).toBe(true)
    flush()
    expect(el.textContent).toBe('light:false')
    expect(created()).toBe(1)

    dispose()
    expect(el.textContent).toBe('')
  })

  it('should render the latest props when updated before the panel loads', async () => {
    const { importFn, created } = setup()
    const el = document.createElement('div')
    const { dispose, update } = __mountComponent(
      el,
      { theme: 'dark', devtoolsOpen: true },
      importFn,
    )
    update({ theme: 'light', devtoolsOpen: true })
    await settle()
    expect(el.textContent).toBe('light:true')
    expect(created()).toBe(1)
    dispose()
  })

  it('should keep the panel tracking reactive props it was given', async () => {
    const { importFn } = setup()
    const el = document.createElement('div')
    // A getter object stands in for the reactive props of the Solid host.
    const [read, write] =
      createSignal<TanStackDevtoolsPluginProps['theme']>('dark')
    const props = {
      get theme() {
        return read()
      },
      devtoolsOpen: true,
    }
    const { dispose } = __mountComponent(el, props, importFn)
    await settle()
    expect(el.textContent).toBe('dark:true')

    write('light')
    flush()
    expect(el.textContent).toBe('light:true')
    dispose()
  })

  it('should report that the props were not applied when the panel failed to load', async () => {
    const el = document.createElement('div')
    const failure = new Error('Failed to load chunk')
    const report = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      const { dispose, update } = __mountComponent(
        el,
        { theme: 'dark', devtoolsOpen: true },
        () => Promise.reject(failure),
      )
      await settle()
      expect(report).toHaveBeenCalledWith(
        '[TanStack Devtools] Failed to load the panel:',
        failure,
      )
      expect(update({ theme: 'light', devtoolsOpen: true })).toBe(false)
      dispose()
    } finally {
      report.mockRestore()
    }
  })
})
