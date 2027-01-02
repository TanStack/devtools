import { PLUGIN_CONTAINER_ID, TanStackDevtoolsCore } from '@tanstack/devtools'
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type {
  ClientEventBusConfig,
  TanStackDevtoolsConfig,
  TanStackDevtoolsPlugin,
  TanStackDevtoolsPluginProps,
  TanStackDevtoolsTheme,
} from '@tanstack/devtools'
import type { ReactElement, ReactNode } from 'react'

/**
 * `T` without `{}`, which `ReactNode` includes in the types of React 17 and older, and which accepts
 * any object.
 */
type WithoutEmptyObject<T> = T extends unknown
  ? {} extends T
    ? never
    : T
  : never

/**
 * What React can render, except a promise: React 18 and older throw on one, and React 19 suspends
 * the app that renders the devtools until it resolves.
 */
type RenderedNode = Exclude<WithoutEmptyObject<ReactNode>, Promise<unknown>>

type PluginRender =
  | RenderedNode
  | ((el: HTMLElement, props: TanStackDevtoolsPluginProps) => RenderedNode)

type TriggerProps = {
  theme: TanStackDevtoolsTheme
}

type TriggerRender =
  | RenderedNode
  | ((el: HTMLElement, props: TriggerProps) => RenderedNode)

/**
 * A plugin for {@link TanStackDevtools}, with its pane and title rendered by React.
 */
export type TanStackDevtoolsReactPlugin = Omit<
  TanStackDevtoolsPlugin,
  'render' | 'name'
> & {
  /**
   * The render function can be a React element, another value that React can render, such as a
   * string or `null`, or a function that returns one of them.
   * A function is called with the mount element and the plugin props, again whenever those props
   * change. Any other value is rendered directly, without the props.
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
  render: PluginRender
  /**
   * Name to be displayed in the devtools UI.
   * If a string, it will be used as the plugin name.
   * If a React element or another value that React can render, it will be rendered as the title.
   * If a function, it will be called with the mount element and the plugin props, without
   * `visible`, and the value it returns will be rendered as the title.
   * A title that renders nothing, such as `null`, leaves the plugin without a visible label.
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
  name: string | PluginRender
}

type TanStackDevtoolsReactConfig = Omit<
  Partial<TanStackDevtoolsConfig>,
  'customTrigger'
> & {
  /**
   * Optional custom trigger component for the devtools.
   * It can be a React element, another value that React can render, or a function that returns one of
   * them.
   * A falsy value, such as `null` or `false`, keeps the default trigger.
   * @example
   * ```tsx
   * const config = {
   *   customTrigger: <CustomTriggerComponent />,
   * }
   * ```
   */
  customTrigger?: TriggerRender
}

/**
 * The props accepted by {@link TanStackDevtools}.
 */
export interface TanStackDevtoolsReactInit {
  /**
   * Array of plugins to be used in the devtools.
   * Each plugin should have a `render` that is a React element or a function that returns one.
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
  plugins?: Array<TanStackDevtoolsReactPlugin>
  /**
   * Configuration for the devtools shell. These configuration options are used to set the
   * initial state of the devtools when it is started for the first time. Afterwards,
   * the settings are persisted in local storage and changed through the settings panel.
   *
   * The function-valued options, `customTrigger` and `openSourceUrl`, are never
   * persisted, so they keep following the config after mount.
   * `hideInAutomation` is always read from this config, even if there are saved settings.
   */
  config?: TanStackDevtoolsReactConfig
  /**
   * Configuration for the TanStack Devtools client event bus. It is read once, when the devtools
   * are created, so later changes have no effect.
   */
  eventBusConfig?: ClientEventBusConfig
}

type Portals = Record<string, { container: HTMLElement; element: RenderedNode }>

// Plugins can change the mount id during render. Keep the original portal
// key for updates and cleanup across theme and open-state changes.
const portalIds = new WeakMap<HTMLElement, string>()

const registerPortal = (
  Component: PluginRender,
  setPortals: React.Dispatch<React.SetStateAction<Portals>>,
  e: HTMLElement,
  props: TanStackDevtoolsPluginProps,
) => {
  const id = portalIds.get(e) ?? e.id
  const isFound = e.ownerDocument.getElementById(e.id) !== null
  if (isFound) portalIds.set(e, id)
  const element =
    typeof Component === 'function' ? Component(e, props) : Component

  setPortals((prev) => {
    const container = isFound ? e : prev[id]?.container
    if (!container) return prev
    return { ...prev, [id]: { container, element } }
  })
}

const omitKey = <T,>(record: Record<string, T>, key: string) => {
  if (!(key in record)) return record
  const { [key]: _, ...rest } = record
  return rest
}

/**
 * Mounts the devtools and renders the `plugins` into them as part of the React tree of the app, so
 * plugins can read its context. The devtools mount in an effect, so the server only renders an
 * empty `<div>`.
 * @param props - The plugins to show, and the initial configuration of the devtools.
 * @returns The element that hosts the devtools, and the portals of the plugins.
 * @example
 * ```tsx
 * import { TanStackDevtools } from '@tanstack/react-devtools'
 *
 * function App() {
 *   return (
 *     <TanStackDevtools
 *       plugins={[{ name: 'Your Plugin', render: <CustomPluginComponent /> }]}
 *     />
 *   )
 * }
 * ```
 */
export const TanStackDevtools = ({
  plugins,
  config,
  eventBusConfig,
}: TanStackDevtoolsReactInit): ReactElement | null => {
  const devToolRef = useRef<HTMLDivElement>(null)

  const [pluginPortals, setPluginPortals] = useState<Portals>({})
  const [titlePortals, setTitlePortals] = useState<Portals>({})
  // The core calls `customTrigger` with its element and props. The element
  // itself is derived from the current `config.customTrigger` at render time.
  const [triggerTarget, setTriggerTarget] = useState<{
    el: HTMLElement
    props: TriggerProps
  } | null>(null)

  const pluginsMap: Array<TanStackDevtoolsPlugin> = useMemo(
    () =>
      plugins?.map((plugin) => {
        return {
          ...plugin,
          name:
            typeof plugin.name === 'string'
              ? plugin.name
              : (e, props) =>
                  registerPortal(plugin.name, setTitlePortals, e, props),
          destroyTitle: (heading) => {
            const id = portalIds.get(heading)
            if (id !== undefined) {
              // A replacement heading can already own the same portal key.
              setTitlePortals((prev) =>
                prev[id]?.container === heading ? omitKey(prev, id) : prev,
              )
            }
            plugin.destroyTitle?.(heading)
          },
          render: (e, props) =>
            registerPortal(plugin.render, setPluginPortals, e, props),
          // The core calls this when a plugin's pane closes. Dropping the
          // portal state unmounts the portal on the next React commit, which
          // may land after the core has detached the pane element.
          destroy: (pluginId) => {
            setPluginPortals((prev) =>
              omitKey(prev, `${PLUGIN_CONTAINER_ID}-${pluginId}`),
            )
            plugin.destroy?.(pluginId)
          },
        }
      }) ?? [],
    [plugins],
  )

  // Stable across renders, so the core does not re-run the trigger when only
  // the element in `config.customTrigger` changes. A `useState` initializer is
  // kept for the component's lifetime, unlike `useCallback`, which hot reload
  // recreates while the core stays.
  const [coreCustomTrigger] = useState(
    () => (el: HTMLElement, props: TriggerProps) =>
      setTriggerTarget({ el, props }),
  )

  const [devtools] = useState(() => {
    const { customTrigger, ...coreConfig } = config || {}
    return new TanStackDevtoolsCore({
      config: {
        ...coreConfig,
        customTrigger: customTrigger ? coreCustomTrigger : undefined,
      },
      eventBusConfig,
      plugins: pluginsMap,
    })
  })

  useEffect(() => {
    devtools.setConfig({
      plugins: pluginsMap,
    })
  }, [devtools, pluginsMap])

  const hasCustomTrigger = Boolean(config?.customTrigger)
  const openSourceUrl = config?.openSourceUrl

  // `customTrigger` and `openSourceUrl` are never persisted, so they follow
  // the config after mount. Both keys are always passed, because the core
  // clears a key passed as `undefined` and keeps a key left out.
  useEffect(() => {
    devtools.setConfig({
      config: {
        customTrigger: hasCustomTrigger ? coreCustomTrigger : undefined,
        openSourceUrl,
      },
    })
  }, [devtools, coreCustomTrigger, hasCustomTrigger, openSourceUrl])

  useEffect(() => {
    if (devToolRef.current) {
      devtools.mount(devToolRef.current)
    }

    return () => devtools.unmount()
  }, [devtools])

  const customTrigger = config?.customTrigger
  const triggerPortal =
    triggerTarget && customTrigger
      ? createPortal(
          typeof customTrigger === 'function'
            ? customTrigger(triggerTarget.el, triggerTarget.props)
            : customTrigger,
          triggerTarget.el,
        )
      : null

  return (
    <>
      <div style={{ position: 'absolute' }} ref={devToolRef} />

      {Object.entries(pluginPortals).map(([key, { container, element }]) =>
        createPortal(<>{element}</>, container, key),
      )}

      {Object.entries(titlePortals).map(([key, { container, element }]) =>
        createPortal(<>{element}</>, container, key),
      )}

      {triggerPortal}
    </>
  )
}
