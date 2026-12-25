import type { JSX } from '@solidjs/web'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'

/**
 * Constructs a devtools core class from a Solid component, which is only loaded when the core
 * mounts. The second class it returns has the same methods, which do nothing. Use it in production
 * to exclude the devtools from your application.
 *
 * `mount` logs a loading error to the console instead of rejecting with it. It rejects if the core
 * is already mounted.
 * @param importFn - A function that returns a dynamic import of the Solid component.
 * @returns The core class, and the no-op core class.
 * @see {@link createSolidPanel} to mount the core class in a Solid component.
 * @example
 * ```ts
 * import { constructCoreClass } from '@tanstack/devtools-utils/solid'
 *
 * const [MyDevtoolsCore, NoOpMyDevtoolsCore] = constructCoreClass(
 *   () => import('./MyDevtools'),
 * )
 * ```
 */
export function constructCoreClass(
  importFn: () => Promise<{
    default: (props: TanStackDevtoolsPluginProps) => JSX.Element
  }>,
) {
  class DevtoolsCore {
    #isMounted = false
    #isMounting = false
    #mountFailed = false
    #abortMount = false
    #props?: TanStackDevtoolsPluginProps
    #dispose?: () => void
    #update?: (props: TanStackDevtoolsPluginProps) => boolean

    constructor() {}

    async mount<T extends HTMLElement>(
      el: T,
      props: TanStackDevtoolsPluginProps,
    ) {
      if (this.#isMounted || this.#isMounting) {
        throw new Error('Devtools is already mounted')
      }
      this.#isMounting = true
      this.#mountFailed = false
      this.#abortMount = false
      this.#props = props

      try {
        const { __mountComponent } = await import('./class-mount-impl')
        // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- can be set by unmount() during await
        if (this.#abortMount) {
          this.#isMounting = false
          return
        }

        // `update` may have replaced the props while the module loaded.
        const mounted = __mountComponent(el, this.#props ?? props, importFn)
        this.#dispose = mounted.dispose
        this.#update = mounted.update
        this.#isMounted = true
        this.#isMounting = false
      } catch (err) {
        this.#isMounting = false
        this.#mountFailed = !this.#abortMount
        console.error('[TanStack Devtools] Failed to load:', err)
      }
    }

    unmount() {
      // The adapter still runs its effect cleanup when mounting failed.
      if (this.#mountFailed) {
        this.#mountFailed = false
        return
      }
      if (!this.#isMounted && !this.#isMounting) {
        throw new Error('Devtools is not mounted')
      }

      if (this.#isMounting) {
        this.#abortMount = true
        this.#isMounting = false
        return
      }

      this.#dispose?.()
      this.#isMounted = false
    }

    /**
     * Passes new props to the mounted panel, which keeps its state. While the
     * panel is still mounting, it mounts with these props instead.
     * @param props - The new props, which replace all the previous ones.
     * @returns `false` when the props were not applied: the core is not
     * mounted, or its last mount or the panel failed to load. Mount it again
     * to show them.
     */
    update(props: TanStackDevtoolsPluginProps): boolean {
      if (this.#isMounting) {
        this.#props = props
        return true
      }
      if (!this.#isMounted) return false
      return this.#update?.(props) ?? true
    }
  }

  class NoOpDevtoolsCore extends DevtoolsCore {
    constructor() {
      super()
    }
    async mount<T extends HTMLElement>(
      _el: T,
      _props: TanStackDevtoolsPluginProps,
    ) {}
    unmount() {}
    update(_props: TanStackDevtoolsPluginProps): boolean {
      return true
    }
  }

  return [DevtoolsCore, NoOpDevtoolsCore] as const
}

/**
 * The type of the core class returned by {@link constructCoreClass}, as `createSolidPanel` takes
 * it.
 */
export type ClassType = ReturnType<typeof constructCoreClass>[0]
