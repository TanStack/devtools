import { insert, render } from '@solidjs/web'
import { createComponent, createSignal, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'
import type { Component } from 'solid-js'

export function __mountComponent(
  el: HTMLElement,
  props: TanStackDevtoolsPluginProps,
  importFn: () => Promise<{
    default: (props: TanStackDevtoolsPluginProps) => JSX.Element
  }>,
): {
  dispose: () => void
  update: (props: TanStackDevtoolsPluginProps) => boolean
} {
  // The panel reads its props through this signal, so `update` changes them in
  // place and the panel keeps its state. The props object is kept as given:
  // the Solid host passes reactive props, which the panel then still tracks.
  const [current, setCurrent] = createSignal(props)
  const panelProps = reactiveProps(current)

  // Loaded by hand rather than with `lazy`, which would need a `Loading`
  // boundary to keep the root from waiting on the chunk.
  const [panel, setPanel] =
    createSignal<Component<TanStackDevtoolsPluginProps>>()
  let loadFailed = false
  importFn().then(
    (mod) => setPanel(() => mod.default),
    // The panel stays empty. `unmount()` still works, so a new mount can try
    // again, and `update` reports the failure so the caller can do so.
    (err: unknown) => {
      loadFailed = true
      console.error('[TanStack Devtools] Failed to load the panel:', err)
    },
  )

  // Built without JSX, so the tests can render it without the Solid compiler.
  const dispose = render(() => {
    const container = document.createElement('div')
    container.style.height = '100%'
    // Set once, when the chunk arrives.
    insert(container, () => {
      const Panel = panel()
      return Panel && untrack(() => createComponent(Panel, panelProps))
    })
    return container
  }, el)

  return {
    dispose,
    update: (next) => {
      setCurrent(() => next)
      return !loadFailed
    },
  }
}

/** Props that read each key from the latest object in `source`. */
function reactiveProps<T extends object>(source: () => T): T {
  const read = (key: PropertyKey) =>
    (source() as Record<PropertyKey, unknown>)[key]
  const has = (key: PropertyKey) => key in untrack(source)
  return new Proxy({} as T, {
    get: (_, key) => read(key),
    has: (_, key) => has(key),
    ownKeys: () => Reflect.ownKeys(untrack(source)),
    getOwnPropertyDescriptor: (_, key) =>
      has(key)
        ? { configurable: true, enumerable: true, get: () => read(key) }
        : undefined,
  })
}
