import { describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive, shallowRef } from 'vue'
import { createVuePanel } from './panel'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'

describe('createVuePanel', () => {
  it('mounts the core devtools with the devtools props', () => {
    const mount =
      vi.fn<(el: HTMLElement, props?: TanStackDevtoolsPluginProps) => void>()
    const [Panel] = createVuePanel(
      class {
        mount = mount
        unmount() {}
      },
    )
    const host = document.createElement('div')
    const devtoolsProps = { theme: 'dark' as const, devtoolsOpen: true }

    const app = createApp({
      render: () => h(Panel, { devtoolsProps }),
    })
    app.mount(host)

    expect(mount).toHaveBeenCalledWith(
      expect.any(HTMLDivElement),
      devtoolsProps,
    )

    app.unmount()
  })

  it('unmounts the core devtools when the panel unmounts', () => {
    const mount =
      vi.fn<(el: HTMLElement, props?: TanStackDevtoolsPluginProps) => void>()
    const unmount = vi.fn<() => void>()
    const [Panel] = createVuePanel(
      class {
        mount = mount
        unmount = unmount
      },
    )
    const host = document.createElement('div')

    const app = createApp({
      render: () =>
        h(Panel, { devtoolsProps: { theme: 'dark', devtoolsOpen: true } }),
    })
    app.mount(host)
    expect(mount).toHaveBeenCalledTimes(1)

    app.unmount()
    expect(unmount).toHaveBeenCalledTimes(1)
  })

  it('unmounts a core devtools class that uses private fields', () => {
    const unmount = vi.fn<(el: HTMLElement | null) => void>()
    const [Panel] = createVuePanel(
      class {
        #el: HTMLElement | null = null
        mount(el: HTMLElement) {
          this.#el = el
        }
        unmount() {
          unmount(this.#el)
        }
      },
    )
    const host = document.createElement('div')

    const app = createApp({
      render: () =>
        h(Panel, { devtoolsProps: { theme: 'dark', devtoolsOpen: true } }),
    })
    app.mount(host)

    app.unmount()
    expect(unmount).toHaveBeenCalledTimes(1)
    expect(unmount).toHaveBeenCalledWith(expect.any(HTMLDivElement))
  })

  it("re-mounts a core devtools without 'update' with the new devtools props when they change", async () => {
    const constructor = vi.fn<(props: TanStackDevtoolsPluginProps) => void>()
    const mount =
      vi.fn<(el: HTMLElement, props?: TanStackDevtoolsPluginProps) => void>()
    const unmount = vi.fn<() => void>()
    const [Panel] = createVuePanel(
      class {
        constructor(props: TanStackDevtoolsPluginProps) {
          constructor(props)
        }
        mount = mount
        unmount = unmount
      },
    )
    const host = document.createElement('div')
    const devtoolsProps = shallowRef<TanStackDevtoolsPluginProps>({
      theme: 'dark',
      devtoolsOpen: true,
    })

    const app = createApp({
      render: () => h(Panel, { devtoolsProps: devtoolsProps.value }),
    })
    app.mount(host)
    expect(mount).toHaveBeenCalledTimes(1)
    expect(unmount).not.toHaveBeenCalled()

    devtoolsProps.value = { theme: 'light', devtoolsOpen: true }
    await nextTick()

    expect(unmount).toHaveBeenCalledTimes(1)
    expect(constructor).toHaveBeenCalledTimes(2)
    expect(constructor).toHaveBeenLastCalledWith({
      theme: 'light',
      devtoolsOpen: true,
    })
    expect(mount).toHaveBeenCalledTimes(2)
    expect(mount).toHaveBeenLastCalledWith(expect.any(HTMLDivElement), {
      theme: 'light',
      devtoolsOpen: true,
    })
    expect(unmount.mock.contexts[0]).toBe(mount.mock.contexts[0])
    expect(mount.mock.contexts[1]).not.toBe(mount.mock.contexts[0])

    app.unmount()
    expect(unmount).toHaveBeenCalledTimes(2)
  })

  it('does not re-mount the core devtools when new devtools props have the same values', async () => {
    const mount =
      vi.fn<(el: HTMLElement, props?: TanStackDevtoolsPluginProps) => void>()
    const unmount = vi.fn<() => void>()
    const [Panel] = createVuePanel(
      class {
        mount = mount
        unmount = unmount
      },
    )
    const host = document.createElement('div')
    const devtoolsProps = shallowRef<TanStackDevtoolsPluginProps>({
      theme: 'dark',
      devtoolsOpen: true,
    })

    const app = createApp({
      render: () => h(Panel, { devtoolsProps: devtoolsProps.value }),
    })
    app.mount(host)

    devtoolsProps.value = { theme: 'dark', devtoolsOpen: true }
    await nextTick()

    expect(mount).toHaveBeenCalledTimes(1)
    expect(unmount).not.toHaveBeenCalled()

    app.unmount()
  })

  it('re-mounts the core devtools when new devtools props have different keys with the same values', async () => {
    const mount =
      vi.fn<(el: HTMLElement, props?: TanStackDevtoolsPluginProps) => void>()
    const unmount = vi.fn<() => void>()
    const [Panel] = createVuePanel(
      class {
        mount = mount
        unmount = unmount
      },
    )
    const host = document.createElement('div')
    const devtoolsProps = shallowRef<
      TanStackDevtoolsPluginProps & Record<string, unknown>
    >({
      theme: 'dark',
      devtoolsOpen: true,
      a: undefined,
    })

    const app = createApp({
      render: () => h(Panel, { devtoolsProps: devtoolsProps.value }),
    })
    app.mount(host)

    devtoolsProps.value = { theme: 'dark', devtoolsOpen: true, b: undefined }
    await nextTick()

    expect(unmount).toHaveBeenCalledTimes(1)
    expect(mount).toHaveBeenCalledTimes(2)
    expect(mount).toHaveBeenLastCalledWith(expect.any(HTMLDivElement), {
      theme: 'dark',
      devtoolsOpen: true,
      b: undefined,
    })

    app.unmount()
  })

  it('mounts the core devtools on the next devtools props change after a failed mount', async () => {
    const mount =
      vi.fn<(el: HTMLElement, props?: TanStackDevtoolsPluginProps) => void>()
    const update = vi.fn<(props: TanStackDevtoolsPluginProps) => boolean>(
      () => true,
    )
    let shouldThrow = true
    const [Panel] = createVuePanel(
      class {
        constructor() {
          if (shouldThrow) throw new Error('mount failed')
        }
        mount = mount
        update = update
        unmount() {}
      },
    )
    const host = document.createElement('div')
    const devtoolsProps = shallowRef<TanStackDevtoolsPluginProps>({
      theme: 'dark',
      devtoolsOpen: true,
    })
    const errorHandler = vi.fn<(err: unknown) => void>()

    const app = createApp({
      render: () => h(Panel, { devtoolsProps: devtoolsProps.value }),
    })
    app.config.errorHandler = errorHandler
    app.mount(host)
    expect(errorHandler).toHaveBeenCalledTimes(1)
    expect(mount).not.toHaveBeenCalled()

    shouldThrow = false
    devtoolsProps.value = { theme: 'light', devtoolsOpen: true }
    await nextTick()

    expect(update).not.toHaveBeenCalled()
    expect(mount).toHaveBeenCalledTimes(1)
    expect(mount).toHaveBeenCalledWith(expect.any(HTMLDivElement), {
      theme: 'light',
      devtoolsOpen: true,
    })

    app.unmount()
  })

  it("re-mounts a core devtools without 'update' when a value of the same reactive devtools props changes in place", async () => {
    const mount =
      vi.fn<(el: HTMLElement, props?: TanStackDevtoolsPluginProps) => void>()
    const unmount = vi.fn<() => void>()
    const [Panel] = createVuePanel(
      class {
        mount = mount
        unmount = unmount
      },
    )
    const host = document.createElement('div')
    const devtoolsProps = reactive<TanStackDevtoolsPluginProps>({
      theme: 'dark',
      devtoolsOpen: true,
    })

    const app = createApp({
      render: () => h(Panel, { devtoolsProps }),
    })
    app.mount(host)
    expect(mount).toHaveBeenCalledTimes(1)

    devtoolsProps.theme = 'dark'
    await nextTick()

    expect(mount).toHaveBeenCalledTimes(1)
    expect(unmount).not.toHaveBeenCalled()

    devtoolsProps.theme = 'light'
    await nextTick()

    expect(unmount).toHaveBeenCalledTimes(1)
    expect(mount).toHaveBeenCalledTimes(2)
    expect(mount).toHaveBeenLastCalledWith(expect.any(HTMLDivElement), {
      theme: 'light',
      devtoolsOpen: true,
    })

    app.unmount()
  })

  it('updates the core devtools in place when a value in the devtools props changes', async () => {
    const constructor = vi.fn<(props: TanStackDevtoolsPluginProps) => void>()
    const mount =
      vi.fn<(el: HTMLElement, props?: TanStackDevtoolsPluginProps) => void>()
    const update = vi.fn<(props: TanStackDevtoolsPluginProps) => boolean>(
      () => true,
    )
    const unmount = vi.fn<() => void>()
    const [Panel] = createVuePanel(
      class {
        constructor(props: TanStackDevtoolsPluginProps) {
          constructor(props)
        }
        mount = mount
        update = update
        unmount = unmount
      },
    )
    const host = document.createElement('div')
    const devtoolsProps = shallowRef<TanStackDevtoolsPluginProps>({
      theme: 'dark',
      devtoolsOpen: true,
    })

    const app = createApp({
      render: () => h(Panel, { devtoolsProps: devtoolsProps.value }),
    })
    app.mount(host)
    expect(mount).toHaveBeenCalledTimes(1)

    devtoolsProps.value = { theme: 'light', devtoolsOpen: true }
    await nextTick()

    expect(update).toHaveBeenCalledTimes(1)
    expect(update).toHaveBeenCalledWith({ theme: 'light', devtoolsOpen: true })
    expect(update.mock.contexts[0]).toBe(mount.mock.contexts[0])
    expect(constructor).toHaveBeenCalledTimes(1)
    expect(mount).toHaveBeenCalledTimes(1)
    expect(unmount).not.toHaveBeenCalled()

    app.unmount()
    expect(unmount).toHaveBeenCalledTimes(1)
  })

  it('does not update the core devtools when new devtools props have the same values', async () => {
    const mount =
      vi.fn<(el: HTMLElement, props?: TanStackDevtoolsPluginProps) => void>()
    const update = vi.fn<(props: TanStackDevtoolsPluginProps) => boolean>(
      () => true,
    )
    const unmount = vi.fn<() => void>()
    const [Panel] = createVuePanel(
      class {
        mount = mount
        update = update
        unmount = unmount
      },
    )
    const host = document.createElement('div')
    const devtoolsProps = shallowRef<TanStackDevtoolsPluginProps>({
      theme: 'dark',
      devtoolsOpen: true,
    })

    const app = createApp({
      render: () => h(Panel, { devtoolsProps: devtoolsProps.value }),
    })
    app.mount(host)

    devtoolsProps.value = { theme: 'dark', devtoolsOpen: true }
    await nextTick()

    expect(update).not.toHaveBeenCalled()
    expect(mount).toHaveBeenCalledTimes(1)
    expect(unmount).not.toHaveBeenCalled()

    app.unmount()
  })

  it('updates the core devtools in place when a value of the same reactive devtools props changes in place', async () => {
    const mount =
      vi.fn<(el: HTMLElement, props?: TanStackDevtoolsPluginProps) => void>()
    const update = vi.fn<(props: TanStackDevtoolsPluginProps) => boolean>(
      () => true,
    )
    const unmount = vi.fn<() => void>()
    const [Panel] = createVuePanel(
      class {
        mount = mount
        update = update
        unmount = unmount
      },
    )
    const host = document.createElement('div')
    const devtoolsProps = reactive<TanStackDevtoolsPluginProps>({
      theme: 'dark',
      devtoolsOpen: true,
    })

    const app = createApp({
      render: () => h(Panel, { devtoolsProps }),
    })
    app.mount(host)

    devtoolsProps.theme = 'light'
    await nextTick()

    expect(update).toHaveBeenCalledTimes(1)
    expect(update).toHaveBeenCalledWith({ theme: 'light', devtoolsOpen: true })
    expect(mount).toHaveBeenCalledTimes(1)
    expect(unmount).not.toHaveBeenCalled()

    app.unmount()
  })

  it("re-mounts the core devtools with the new devtools props when 'update' returns false", async () => {
    const mount =
      vi.fn<(el: HTMLElement, props?: TanStackDevtoolsPluginProps) => void>()
    const update = vi.fn<(props: TanStackDevtoolsPluginProps) => boolean>(
      () => false,
    )
    const unmount = vi.fn<() => void>()
    const [Panel] = createVuePanel(
      class {
        mount = mount
        update = update
        unmount = unmount
      },
    )
    const host = document.createElement('div')
    const devtoolsProps = shallowRef<TanStackDevtoolsPluginProps>({
      theme: 'dark',
      devtoolsOpen: true,
    })

    const app = createApp({
      render: () => h(Panel, { devtoolsProps: devtoolsProps.value }),
    })
    app.mount(host)

    devtoolsProps.value = { theme: 'light', devtoolsOpen: true }
    await nextTick()

    expect(update).toHaveBeenCalledTimes(1)
    expect(unmount).toHaveBeenCalledTimes(1)
    expect(unmount.mock.contexts[0]).toBe(mount.mock.contexts[0])
    expect(mount).toHaveBeenCalledTimes(2)
    expect(mount).toHaveBeenLastCalledWith(expect.any(HTMLDivElement), {
      theme: 'light',
      devtoolsOpen: true,
    })
    expect(mount.mock.contexts[1]).not.toBe(mount.mock.contexts[0])

    app.unmount()
    expect(unmount).toHaveBeenCalledTimes(2)
  })

  it("does not re-mount the core devtools when 'update' returns nothing", async () => {
    const mount =
      vi.fn<(el: HTMLElement, props?: TanStackDevtoolsPluginProps) => void>()
    const update = vi.fn<(props: TanStackDevtoolsPluginProps) => void>()
    const unmount = vi.fn<() => void>()
    const [Panel] = createVuePanel(
      class {
        mount = mount
        update = update
        unmount = unmount
      },
    )
    const host = document.createElement('div')
    const devtoolsProps = shallowRef<TanStackDevtoolsPluginProps>({
      theme: 'dark',
      devtoolsOpen: true,
    })

    const app = createApp({
      render: () => h(Panel, { devtoolsProps: devtoolsProps.value }),
    })
    app.mount(host)

    devtoolsProps.value = { theme: 'light', devtoolsOpen: true }
    await nextTick()

    expect(update).toHaveBeenCalledTimes(1)
    expect(mount).toHaveBeenCalledTimes(1)
    expect(unmount).not.toHaveBeenCalled()

    app.unmount()
  })

  it('updates a core devtools class that uses private fields', async () => {
    const update = vi.fn<(el: HTMLElement | null) => void>()
    const [Panel] = createVuePanel(
      class {
        #el: HTMLElement | null = null
        mount(el: HTMLElement) {
          this.#el = el
        }
        update() {
          update(this.#el)
          return true
        }
        unmount() {}
      },
    )
    const host = document.createElement('div')
    const devtoolsProps = shallowRef<TanStackDevtoolsPluginProps>({
      theme: 'dark',
      devtoolsOpen: true,
    })

    const app = createApp({
      render: () => h(Panel, { devtoolsProps: devtoolsProps.value }),
    })
    app.mount(host)

    devtoolsProps.value = { theme: 'light', devtoolsOpen: true }
    await nextTick()

    expect(update).toHaveBeenCalledTimes(1)
    expect(update).toHaveBeenCalledWith(expect.any(HTMLDivElement))

    app.unmount()
  })
})
