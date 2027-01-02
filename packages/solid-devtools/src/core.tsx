import { TanStackDevtoolsCore } from '@tanstack/devtools'
import * as Solid from 'solid-js'
import type {
  ClientEventBusConfig,
  TanStackDevtoolsConfig,
  TanStackDevtoolsPlugin,
  TanStackDevtoolsPluginProps,
  TanStackDevtoolsTheme,
} from '@tanstack/devtools'

// This file works with Solid 1 and Solid 2, so it uses only the `solid-js`
// APIs that both have, and no JSX (the two compilers emit different code).
const {
  children,
  createMemo,
  createRoot,
  createSignal,
  getOwner,
  onCleanup,
  runWithOwner,
} = Solid
// Only Solid 1 has `catchError`, and only Solid 2 has `Errored`. These types are
// Solid 2's. Destructure them: Rspack fails the build on `Solid.Errored` if
// `solid-js` has no such export.
const { catchError, Errored } = Solid as typeof Solid & {
  catchError?: <T>(fn: () => T, handler: (error: unknown) => void) => T
}

const isSolid2: boolean = 'onSettled' in Solid
/**
 * Runs `apply` with the value of `compute` now and each time it changes.
 * Solid 2 splits an effect into these two functions; Solid 1 runs one
 * function, so the tracked read and the untracked write go in it in order.
 * @param compute - Reads the value. The signals it reads are tracked.
 * @param apply - Receives the value. The signals it reads are not tracked.
 */
function watch<T>(compute: () => T, apply: (value: T) => void) {
  if (isSolid2) {
    ;(Solid.createEffect as any)(compute, apply)
  } else {
    ;(Solid.createEffect as any)(() => {
      const value = compute()
      Solid.untrack(() => apply(value))
    })
  }
}

/**
 * Puts `values` into `el` in order. Nodes that are already in place stay
 * attached, so an input that is not replaced keeps its focus. Only nodes that
 * this function put in `el` are removed.
 * @param el - The element to fill.
 * @param current - The nodes the previous call returned, or an empty array for the first call.
 * @param values - The nodes, strings and numbers to show. Other values are skipped.
 * @returns The nodes that are now in `el`, to pass as `current` to the next call.
 */
function place(el: Element, current: Array<Node>, values: Array<unknown>) {
  const next = values.flatMap((value) =>
    value instanceof Node
      ? [value]
      : typeof value === 'string' || typeof value === 'number'
        ? [document.createTextNode(String(value))]
        : [],
  )
  for (const node of current) {
    if (!next.includes(node) && node.parentNode === el) el.removeChild(node)
  }
  let anchor: Node | null = null
  for (let i = next.length - 1; i >= 0; i--) {
    const node = next[i]!
    if (node.parentNode !== el || node.nextSibling !== anchor) {
      el.insertBefore(node, anchor)
    }
    anchor = node
  }
  return next
}

/**
 * A Solid element: `JSX.Element` in Solid 1, `Element` in Solid 2. It has no
 * function type in it, so TypeScript can still type the `render` callback.
 */
type SolidElement = object | string | number | boolean | null | undefined

type SolidPluginRender =
  | SolidElement
  | ((
      el: HTMLDivElement | HTMLHeadingElement,
      props: TanStackDevtoolsPluginProps,
    ) => SolidElement)
/**
 * A plugin for `TanStackDevtools`, with its pane and title rendered by Solid.
 */
export type TanStackDevtoolsSolidPlugin = Omit<
  TanStackDevtoolsPlugin,
  'render' | 'name'
> & {
  /**
   * The render function can be a SolidJS element or a function that returns a SolidJS element.
   * A function is called with the mount element and the plugin props. The props are reactive, so
   * read them where they are used instead of destructuring them. An element is rendered directly,
   * without the props.
   * @example
   * ```tsx
   * const plugin = {
   *   name: 'Your Plugin',
   *   render: (el, props) => <CustomPluginComponent theme={props.theme} />,
   * }
   * ```
   * @example
   * ```tsx
   * const plugin = {
   *   name: 'Your Plugin',
   *   render: <CustomPluginComponent />,
   * }
   * ```
   */
  render: SolidPluginRender
  /**
   * Name to be displayed in the devtools UI.
   * If a string, it will be used as the plugin name.
   * If a Solid element, it will be rendered as the title.
   * If a function, it will be called with the mount element and the plugin props, without
   * `visible`, and the element it returns will be rendered as the title.
   * @example
   * ```tsx
   * const plugin = {
   *   name: 'Your Plugin',
   *   render: () => <CustomPluginComponent />,
   * }
   * ```
   * @example
   * ```tsx
   * const plugin = {
   *   name: <h1>Your Plugin title</h1>,
   *   render: () => <CustomPluginComponent />,
   * }
   * ```
   */
  name: string | SolidPluginRender
}
interface TriggerProps {
  theme: TanStackDevtoolsTheme
}
interface TanStackDevtoolsInit {
  /**
   * Array of plugins to be used in the devtools.
   * Each plugin should have a `render` that is a Solid element or a function that returns one.
   * @example
   * ```tsx
   * <TanStackDevtools
   *   plugins={[
   *     {
   *       id: 'your-plugin-id',
   *       name: 'Your Plugin',
   *       render: <CustomPluginComponent />,
   *     },
   *   ]}
   * />
   * ```
   */
  plugins?: Array<TanStackDevtoolsSolidPlugin>
  /**
   * Configuration for the devtools shell. These configuration options are used to set the
   * initial state of the devtools when it is started for the first time. Afterwards,
   * the settings are persisted in local storage and changed through the settings panel.
   *
   * The function-valued options, `customTrigger` and `openSourceUrl`, are never
   * persisted, so they keep following the config after mount.
   * `hideInAutomation` is always read from this config, even if there are saved settings.
   */
  config?: Omit<Partial<TanStackDevtoolsConfig>, 'customTrigger'> & {
    /**
     * Optional custom trigger component for the devtools.
     * It can be a Solid element or a function that renders one.
     */
    customTrigger?:
      | ((el: HTMLElement, props: TriggerProps) => SolidElement)
      | SolidElement
  }
  /**
   * Configuration for the TanStack Devtools client event bus. It is read once, when the devtools
   * are created, so later changes have no effect.
   */
  eventBusConfig?: ClientEventBusConfig
}

/**
 * Renders nothing. After the first render it mounts the devtools shell into an
 * element at the end of `<body>`, so server and client output always match.
 * @param props - The plugins to show, and the initial configuration of the devtools.
 * @returns Always `null`.
 */
export default function SolidDevtoolsCore(props: TanStackDevtoolsInit) {
  // The shell calls `render`, `name` and `customTrigger` from its own
  // effects, on its own copy of Solid. Each mount node gets a root owned by
  // this component, so plugins see the app's context and are disposed with
  // it. A new call with another renderer replaces the node's previous root.
  const owner = getOwner()
  const mounts = new Map<Element, () => void>()
  // The setter for the props of each pane and title, and what it renders. The
  // shell calls `render` and `name` again whenever its effect re-runs, so a
  // new call with the same renderer only updates these props, and the plugin
  // keeps its nodes and state. Recorded once the first render succeeds.
  const rendered = new WeakMap<
    Element,
    {
      render: SolidPluginRender
      setProps: (props: TanStackDevtoolsPluginProps) => void
      failed: boolean
    }
  >()
  const mountInto = (
    el: Element,
    content: () => unknown,
    state: { failed: boolean },
    // Throw an error of the first render to the caller. The shell then gives
    // a title its fallback label.
    rethrowFirst = false,
  ) => {
    // Replace the previous root even if its cleanup throws.
    try {
      mounts.get(el)?.()
    } catch (error) {
      console.error(error)
    }
    let first = true
    let firstError: { error: unknown } | undefined
    runWithOwner(owner, () =>
      createRoot((dispose) => {
        mounts.set(el, () => {
          try {
            dispose()
          } finally {
            el.replaceChildren()
            mounts.delete(el)
          }
        })
        // An error in the content is caught here and logged, so it can't stop
        // the devtools. Solid 2 halts all updates, the shell's too, on an error
        // that no boundary catches. Solid 1 throws it from whatever update runs
        // the failing computation, which may end after `setProps` returned.
        const fail = (error: unknown) => {
          state.failed = true
          if (first && rethrowFirst) firstError = { error }
          else console.error(error)
        }
        let current: Array<Node> = []
        const mount = () => {
          const guarded = isSolid2
            ? () =>
                Solid.createComponent(Errored, {
                  // Keep the last nodes, as Solid 1 does when an update fails.
                  fallback: (error) => {
                    fail(error())
                    return current
                  },
                  get children() {
                    return content() as SolidElement
                  },
                })
            : content
          const resolved = children(guarded as () => any)
          // Insert the first nodes now, before the plugin's `onMount` runs,
          // so it finds them in the document. The effect then applies updates.
          current = place(el, [], Solid.untrack(resolved.toArray))
          watch(resolved.toArray, (nodes) => {
            current = place(el, current, nodes)
          })
        }
        if (catchError) catchError(mount, fail)
        else mount()
      }),
    )
    first = false
    if (firstError) throw firstError.error
  }
  const convertRender = (
    el: HTMLDivElement | HTMLHeadingElement,
    Component: SolidPluginRender,
    renderProps: TanStackDevtoolsPluginProps,
    rethrowFirst = false,
  ) => {
    const last = rendered.get(el)
    if (
      mounts.has(el) &&
      last !== undefined &&
      last.render === Component &&
      !last.failed
    ) {
      // Copy the props: the shell may reuse and change the object.
      last.setProps({ ...renderProps })
      return
    }
    rendered.delete(el)
    const [current, setProps] = createSignal<TanStackDevtoolsPluginProps>(
      { ...renderProps },
      { equals: haveSameValues },
    )
    const reactive = reactiveProps(current)
    // Once an update fails, the next call creates the root again, even with
    // the same values.
    const entry = { render: Component, setProps, failed: false }
    rendered.set(el, entry)
    mountInto(
      el,
      () =>
        typeof Component === 'function' ? Component(el, reactive) : Component,
      entry,
      rethrowFirst,
    )
  }

  // Convert plugins to the format expected by the core
  const pluginsMap = createMemo<Array<TanStackDevtoolsPlugin> | undefined>(() =>
    props.plugins?.map((plugin) => {
      // The pane elements of this plugin. The shell calls `destroy` when a
      // pane closes, so their roots are disposed then. Title roots are
      // disposed in `destroyTitle`, when the strip removes their heading.
      const panes = new Set<Element>()
      return {
        ...plugin,
        name:
          typeof plugin.name === 'string'
            ? plugin.name
            : (el, renderProps) =>
                convertRender(el, plugin.name, renderProps, true),
        destroyTitle: (heading: HTMLHeadingElement) => {
          // Notify the plugin even if disposing the title throws.
          try {
            mounts.get(heading)?.()
          } finally {
            plugin.destroyTitle?.(heading)
          }
        },
        render: (
          el: HTMLDivElement,
          renderProps: TanStackDevtoolsPluginProps,
        ) => {
          panes.add(el)
          convertRender(el, plugin.render, renderProps)
        },
        destroy: (pluginId: string) => {
          for (const el of panes) mounts.get(el)?.()
          panes.clear()
          plugin.destroy?.(pluginId)
        },
      }
    }),
  )

  const convertTrigger = (el: HTMLElement, triggerProps: TriggerProps) => {
    const Trigger = props.config?.customTrigger
    mountInto(
      el,
      () =>
        typeof Trigger === 'function' ? Trigger(el, triggerProps) : Trigger,
      { failed: false },
    )
  }
  // `customTrigger` and `openSourceUrl` are always passed, so removing one
  // from `config` clears it in the core instead of keeping the previous value.
  const shellConfig = (): Partial<TanStackDevtoolsConfig> => ({
    ...props.config,
    openSourceUrl: props.config?.openSourceUrl,
    customTrigger: props.config?.customTrigger
      ? (el, triggerProps) => convertTrigger(el, triggerProps)
      : undefined,
  })

  let core: TanStackDevtoolsCore | undefined
  let host: HTMLDivElement | undefined
  // Effects run only in the browser and after the first render, so this is
  // where the shell is created and mounted. Later runs pass on new config.
  watch(
    () => ({ config: shellConfig(), eventBusConfig: props.eventBusConfig }),
    ({ config, eventBusConfig }) => {
      if (core) {
        core.setConfig({ config })
        return
      }
      host = document.createElement('div')
      document.body.append(host)
      core = new TanStackDevtoolsCore({
        config,
        eventBusConfig,
        plugins: Solid.untrack(pluginsMap),
      })
      core.mount(host)
    },
  )
  // Update plugins when they change
  watch(pluginsMap, (plugins) => {
    if (plugins) core?.setConfig({ plugins })
  })

  onCleanup(() => {
    core?.unmount()
    host?.remove()
    core = undefined
    for (const dispose of mounts.values()) dispose()
    mounts.clear()
  })
  return null
}

/**
 * Checks whether two objects have the same keys with identical values, compared with `Object.is`.
 * @param a - The previous props.
 * @param b - The next props.
 * @returns `true` if no value changed.
 */
function haveSameValues(a: object, b: object) {
  const prev = a as Record<string, unknown>
  const next = b as Record<string, unknown>
  const keys = Object.keys(next)
  return (
    keys.length === Object.keys(prev).length &&
    keys.every(
      (key) => Object.hasOwn(prev, key) && Object.is(prev[key], next[key]),
    )
  )
}

/**
 * Props that read `source` on each access, so a plugin that reads them in a
 * reactive scope follows the latest values. Each key is a getter, so they stay
 * reactive when Solid spreads or merges them. Listing the keys is untracked:
 * Solid lists them when it merges props, and the keys never change, so only
 * reading a value subscribes to it.
 * @param source - Returns the latest props.
 * @returns A read-only view of the latest props.
 */
function reactiveProps<T extends object>(source: () => T): T {
  const read = (key: PropertyKey) =>
    (source() as Record<PropertyKey, unknown>)[key]
  const has = (key: PropertyKey) => key in Solid.untrack(source)
  return new Proxy({} as T, {
    get: (_, key) => read(key),
    has: (_, key) => has(key),
    ownKeys: () => Reflect.ownKeys(Solid.untrack(source)),
    getOwnPropertyDescriptor: (_, key) =>
      has(key)
        ? { configurable: true, enumerable: true, get: () => read(key) }
        : undefined,
  })
}
