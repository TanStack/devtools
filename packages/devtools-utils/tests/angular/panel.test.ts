import '@angular/compiler'
import { runInInjectionContext, signal } from '@angular/core'
import { createApplication } from '@angular/platform-browser'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAngularPanel } from '../../src/angular/panel'
import type { ApplicationRef } from '@angular/core'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'
import type { DevtoolsPanelProps } from '../../src/angular/panel'

describe('createAngularPanel', () => {
  let appRef: ApplicationRef
  const constructed = vi.fn<(props: TanStackDevtoolsPluginProps) => void>()
  const mount =
    vi.fn<(el: HTMLElement, props: TanStackDevtoolsPluginProps) => void>()
  const unmount = vi.fn<(props: TanStackDevtoolsPluginProps) => void>()
  const update = vi.fn<(props: TanStackDevtoolsPluginProps) => boolean>()

  class CoreClass {
    #props: TanStackDevtoolsPluginProps
    constructor(props: TanStackDevtoolsPluginProps) {
      this.#props = props
      constructed(props)
    }
    mount<T extends HTMLElement>(el: T, props: TanStackDevtoolsPluginProps) {
      mount(el, props)
    }
    unmount() {
      unmount(this.#props)
    }
  }

  // Like the cores built with `constructCoreClass`, passes new props to the
  // mounted panel in place.
  class UpdatableCoreClass extends CoreClass {
    update(props: TanStackDevtoolsPluginProps) {
      return update(props)
    }
  }

  // The devtools host calls the render fn in an injection context and updates
  // `inputs` in place when the core renders the pane again with new props.
  function renderPanel(
    core: typeof CoreClass | (() => Promise<typeof CoreClass>),
  ) {
    const [Panel] = createAngularPanel<DevtoolsPanelProps, CoreClass>(core)
    const render = Panel() as (
      inputs: () => DevtoolsPanelProps,
      host: HTMLElement,
    ) => () => void
    const inputs = signal<DevtoolsPanelProps>({
      theme: 'dark',
      devtoolsOpen: true,
    })
    const host = document.createElement('div')
    const destroy = runInInjectionContext(appRef.injector, () =>
      render(inputs, host),
    )
    return { inputs, destroy }
  }

  beforeEach(async () => {
    appRef = await createApplication()
    constructed.mockClear()
    mount.mockClear()
    unmount.mockClear()
    update.mockReset()
    update.mockReturnValue(true)
  })

  afterEach(() => {
    appRef.destroy()
  })

  it('updates the mounted core devtools in place when the inputs change', async () => {
    const { inputs, destroy } = renderPanel(UpdatableCoreClass)
    await appRef.whenStable()
    expect(constructed).toHaveBeenCalledTimes(1)
    expect(mount).toHaveBeenCalledTimes(1)
    expect(update).not.toHaveBeenCalled()

    inputs.set({ theme: 'light', devtoolsOpen: true })
    await appRef.whenStable()
    expect(update).toHaveBeenCalledTimes(1)
    expect(update).toHaveBeenLastCalledWith({
      theme: 'light',
      devtoolsOpen: true,
    })
    expect(unmount).not.toHaveBeenCalled()
    expect(constructed).toHaveBeenCalledTimes(1)
    expect(mount).toHaveBeenCalledTimes(1)

    destroy()
    expect(unmount).toHaveBeenCalledTimes(1)

    // The panel stops following its inputs once it is destroyed.
    inputs.set({ theme: 'dark', devtoolsOpen: false })
    await appRef.whenStable()
    expect(update).toHaveBeenCalledTimes(1)
  })

  it('does not update the core devtools when new inputs have the same values', async () => {
    const { inputs, destroy } = renderPanel(UpdatableCoreClass)
    await appRef.whenStable()

    inputs.set({ theme: 'dark', devtoolsOpen: true })
    await appRef.whenStable()
    expect(update).not.toHaveBeenCalled()
    expect(mount).toHaveBeenCalledTimes(1)

    destroy()
  })

  it('mounts a new core devtools with the new inputs when the update returns false', async () => {
    const { inputs, destroy } = renderPanel(UpdatableCoreClass)
    await appRef.whenStable()

    update.mockReturnValueOnce(false)
    inputs.set({ theme: 'light', devtoolsOpen: true })
    await appRef.whenStable()
    expect(update).toHaveBeenCalledTimes(1)
    expect(unmount).toHaveBeenCalledTimes(1)
    expect(constructed).toHaveBeenCalledTimes(2)
    expect(constructed).toHaveBeenLastCalledWith({
      theme: 'light',
      devtoolsOpen: true,
    })
    expect(mount).toHaveBeenCalledTimes(2)
    expect(mount).toHaveBeenLastCalledWith(expect.any(HTMLDivElement), {
      theme: 'light',
      devtoolsOpen: true,
    })

    // The new core devtools is updated in place again.
    inputs.set({ theme: 'dark', devtoolsOpen: true })
    await appRef.whenStable()
    expect(update).toHaveBeenCalledTimes(2)
    expect(mount).toHaveBeenCalledTimes(2)

    destroy()
    expect(unmount).toHaveBeenCalledTimes(2)
    expect(unmount).toHaveBeenLastCalledWith({
      theme: 'light',
      devtoolsOpen: true,
    })
  })

  it('unmounts the previous core devtools only once when its replacement cannot be constructed', async () => {
    const reportError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { inputs, destroy } = renderPanel(UpdatableCoreClass)
    await appRef.whenStable()

    update.mockReturnValueOnce(false)
    constructed.mockImplementationOnce(() => {
      throw new Error('constructor failed')
    })
    inputs.set({ theme: 'light', devtoolsOpen: true })
    await appRef.whenStable()
    expect(unmount).toHaveBeenCalledTimes(1)
    expect(mount).toHaveBeenCalledTimes(1)

    destroy()
    expect(unmount).toHaveBeenCalledTimes(1)
    reportError.mockRestore()
  })

  it('updates a lazily loaded core devtools in place when the inputs change', async () => {
    const { inputs, destroy } = renderPanel(() =>
      Promise.resolve(UpdatableCoreClass),
    )
    await appRef.whenStable()
    await vi.waitFor(() => expect(mount).toHaveBeenCalledTimes(1))

    inputs.set({ theme: 'light', devtoolsOpen: true })
    await appRef.whenStable()
    expect(update).toHaveBeenCalledTimes(1)
    expect(unmount).not.toHaveBeenCalled()
    expect(mount).toHaveBeenCalledTimes(1)

    destroy()
    expect(unmount).toHaveBeenCalledTimes(1)
  })

  it('mounts a core devtools without update again with the new inputs when they change', async () => {
    const { inputs, destroy } = renderPanel(CoreClass)
    await appRef.whenStable()
    expect(mount).toHaveBeenCalledTimes(1)
    expect(mount).toHaveBeenLastCalledWith(expect.any(HTMLDivElement), {
      theme: 'dark',
      devtoolsOpen: true,
    })

    inputs.set({ theme: 'light', devtoolsOpen: true })
    await appRef.whenStable()
    expect(unmount).toHaveBeenCalledTimes(1)
    expect(unmount).toHaveBeenLastCalledWith({
      theme: 'dark',
      devtoolsOpen: true,
    })
    expect(constructed).toHaveBeenLastCalledWith({
      theme: 'light',
      devtoolsOpen: true,
    })
    expect(mount).toHaveBeenCalledTimes(2)
    expect(mount).toHaveBeenLastCalledWith(expect.any(HTMLDivElement), {
      theme: 'light',
      devtoolsOpen: true,
    })

    destroy()
    expect(unmount).toHaveBeenCalledTimes(2)
    expect(unmount).toHaveBeenLastCalledWith({
      theme: 'light',
      devtoolsOpen: true,
    })

    // The panel stops following its inputs once it is destroyed.
    inputs.set({ theme: 'dark', devtoolsOpen: false })
    await appRef.whenStable()
    expect(mount).toHaveBeenCalledTimes(2)
  })

  it('does not mount a core devtools without update again when new inputs have the same values', async () => {
    const { inputs, destroy } = renderPanel(CoreClass)
    await appRef.whenStable()

    inputs.set({ theme: 'dark', devtoolsOpen: true })
    await appRef.whenStable()
    expect(unmount).not.toHaveBeenCalled()
    expect(mount).toHaveBeenCalledTimes(1)

    inputs.set({ theme: 'dark', devtoolsOpen: true, label: 'new' })
    await appRef.whenStable()
    expect(unmount).toHaveBeenCalledTimes(1)
    expect(mount).toHaveBeenCalledTimes(2)
    expect(mount).toHaveBeenLastCalledWith(expect.any(HTMLDivElement), {
      theme: 'dark',
      devtoolsOpen: true,
      label: 'new',
    })

    destroy()
  })

  it('mounts a lazily loaded core devtools without update again with the new inputs when they change', async () => {
    const { inputs, destroy } = renderPanel(() => Promise.resolve(CoreClass))
    await appRef.whenStable()
    await vi.waitFor(() => expect(mount).toHaveBeenCalledTimes(1))

    inputs.set({ theme: 'light', devtoolsOpen: true })
    await appRef.whenStable()
    expect(unmount).toHaveBeenCalledTimes(1)
    expect(mount).toHaveBeenCalledTimes(2)
    expect(mount).toHaveBeenLastCalledWith(expect.any(HTMLDivElement), {
      theme: 'light',
      devtoolsOpen: true,
    })

    destroy()
    expect(unmount).toHaveBeenCalledTimes(2)
  })

  it('mounts a lazily loaded core devtools with the inputs it has when it resolves', async () => {
    let resolve!: (core: typeof CoreClass) => void
    const { inputs, destroy } = renderPanel(
      () => new Promise<typeof CoreClass>((r) => (resolve = r)),
    )

    inputs.set({ theme: 'light', devtoolsOpen: true })
    resolve(CoreClass)
    await appRef.whenStable()
    await vi.waitFor(() => expect(mount).toHaveBeenCalledTimes(1))
    expect(mount).toHaveBeenLastCalledWith(expect.any(HTMLDivElement), {
      theme: 'light',
      devtoolsOpen: true,
    })
    expect(unmount).not.toHaveBeenCalled()

    destroy()
    expect(unmount).toHaveBeenCalledTimes(1)
  })

  it('does not mount a lazily loaded core devtools after the panel is destroyed', async () => {
    const { destroy } = renderPanel(() => Promise.resolve(CoreClass))
    destroy()

    await appRef.whenStable()
    await new Promise((resolve) => setTimeout(resolve))
    expect(constructed).not.toHaveBeenCalled()
    expect(mount).not.toHaveBeenCalled()
  })
})
