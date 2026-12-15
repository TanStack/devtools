import { PLUGIN_CONTAINER_ID, TanStackDevtoolsCore } from '@tanstack/devtools'
import { render } from 'preact'
import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import type {
  ClientEventBusConfig,
  TanStackDevtoolsConfig,
  TanStackDevtoolsPlugin,
  TanStackDevtoolsPluginProps,
  TanStackDevtoolsTheme,
} from '@tanstack/devtools'
import type { ComponentChildren, JSX } from 'preact'

type PluginRender =
  | JSX.Element
  | ((el: HTMLElement, props: TanStackDevtoolsPluginProps) => JSX.Element)

type TriggerProps = {
  theme: TanStackDevtoolsTheme
}

type TriggerRender =
  | JSX.Element
  | ((el: HTMLElement, props: TriggerProps) => JSX.Element)

export type TanStackDevtoolsPreactPlugin = Omit<
  TanStackDevtoolsPlugin,
  'render' | 'name'
> & {
  /**
   * The render function can be a Preact element or a function that returns a Preact element.
   * If it's a function, it will be called to render the plugin, otherwise it will be rendered directly.
   *
   * Example:
   * ```jsx
   *   {
   *     render: () => <CustomPluginComponent />,
   *   }
   * ```
   * or
   * ```jsx
   *   {
   *     render: <CustomPluginComponent />,
   *   }
   * ```
   */
  render: PluginRender
  /**
   * Name to be displayed in the devtools UI.
   * If a string, it will be used as the plugin name.
   * If a function, it will be called with the mount element.
   *
   * Example:
   * ```jsx
   *   {
   *     name: "Your Plugin",
   *     render: () => <CustomPluginComponent />,
   *   }
   * ```
   * or
   * ```jsx
   *   {
   *     name:  <h1>Your Plugin title</h1>,
   *     render: () => <CustomPluginComponent />,
   *   }
   * ```
   */
  name: string | PluginRender
}

type TanStackDevtoolsPreactConfig = Omit<
  Partial<TanStackDevtoolsConfig>,
  'customTrigger'
> & {
  /**
   * Optional custom trigger component for the devtools.
   * It can be a Preact element or a function that renders one.
   *
   * Example:
   * ```jsx
   *   {
   *     customTrigger: <CustomTriggerComponent />,
   *   }
   * ```
   */
  customTrigger?: TriggerRender
}

export interface TanStackDevtoolsPreactInit {
  /**
   * Array of plugins to be used in the devtools.
   * Each plugin should have a `render` function that returns a Preact element or a function
   *
   * Example:
   * ```jsx
   * <TanStackDevtools
   *   plugins={[
   *     {
   *       id: "your-plugin-id",
   *       name: "Your Plugin",
   *       render: <CustomPluginComponent />,
   *     }
   *   ]}
   * />
   * ```
   */
  plugins?: Array<TanStackDevtoolsPreactPlugin>
  /**
   * Configuration for the devtools shell. These configuration options are used to set the
   * initial state of the devtools when it is started for the first time. Afterwards,
   * the settings are persisted in local storage and changed through the settings panel.
   *
   * `customTrigger` and `openSourceUrl` are never persisted, so they keep following
   * this prop after mount.
   */
  config?: TanStackDevtoolsPreactConfig
  /**
   * Configuration for the TanStack Devtools client event bus.
   */
  eventBusConfig?: ClientEventBusConfig
}

// Hands the portal's context to the separate root, so plugins can read the app's providers.
function ContextProvider(
  this: { getChildContext?: () => object },
  props: { context: object; children: ComponentChildren },
) {
  this.getChildContext = () => props.context
  return props.children
}

// Core `createPortal` only exists in Preact 11, and `preact/compat` patches global options.
function Portal(
  {
    children,
    container,
  }: {
    children: JSX.Element
    container: HTMLElement
  },
  context: object,
) {
  useEffect(() => {
    render(
      <ContextProvider context={context}>{children}</ContextProvider>,
      container,
    )
  })

  useEffect(() => {
    return () => {
      render(null, container)
    }
  }, [container])

  return null
}

const convertRender = (
  Component: PluginRender,
  setComponents: (
    value:
      | Record<string, JSX.Element>
      | ((prev: Record<string, JSX.Element>) => Record<string, JSX.Element>),
  ) => void,
  e: HTMLElement,
  props: TanStackDevtoolsPluginProps,
) => {
  const element =
    typeof Component === 'function' ? Component(e, props) : Component

  setComponents((prev) => ({
    ...prev,
    [e.getAttribute('id') as string]: element,
  }))
}

const omitKey = <T,>(record: Record<string, T>, key: string) => {
  if (!(key in record)) return record
  const { [key]: _, ...rest } = record
  return rest
}

export const TanStackDevtools = ({
  plugins,
  config,
  eventBusConfig,
}: TanStackDevtoolsPreactInit): JSX.Element | null => {
  const devToolRef = useRef<HTMLDivElement>(null)
  // Pane elements by container id, so `destroy` can unmount synchronously.
  const panesRef = useRef(new Map<string, HTMLElement>())

  const [pluginContainers, setPluginContainers] = useState<
    Record<string, HTMLElement>
  >({})
  const [titleContainers, setTitleContainers] = useState<
    Record<string, HTMLElement>
  >({})
  // The core calls `customTrigger` with its element and props. The element
  // itself is derived from the current `config.customTrigger` at render time.
  const [triggerTarget, setTriggerTarget] = useState<{
    el: HTMLElement
    props: TriggerProps
  } | null>(null)

  const [PluginComponents, setPluginComponents] = useState<
    Record<string, JSX.Element>
  >({})
  const [TitleComponents, setTitleComponents] = useState<
    Record<string, JSX.Element>
  >({})

  const pluginsMap: Array<TanStackDevtoolsPlugin> = useMemo(
    () =>
      plugins?.map((plugin) => {
        return {
          ...plugin,
          name:
            typeof plugin.name === 'string'
              ? plugin.name
              : (e, theme) => {
                  const id = e.getAttribute('id')!
                  const target = e.ownerDocument.getElementById(id)

                  if (target) {
                    setTitleContainers((prev) => ({
                      ...prev,
                      [id]: e,
                    }))
                  }

                  convertRender(
                    plugin.name as PluginRender,
                    setTitleComponents,
                    e,
                    theme,
                  )
                },
          render: (e, theme) => {
            const id = e.getAttribute('id')!
            const target = e.ownerDocument.getElementById(id)

            if (target) {
              panesRef.current.set(id, e)
              setPluginContainers((prev) => ({
                ...prev,
                [id]: e,
              }))
            }

            convertRender(plugin.render, setPluginComponents, e, theme)
          },
          // The shell calls this when a plugin's pane closes, before detaching
          // the pane element. The tree is unmounted right away, because the
          // state update below only removes the portal in a later render.
          destroy: (pluginId) => {
            const id = `${PLUGIN_CONTAINER_ID}-${pluginId}`
            const pane = panesRef.current.get(id)
            if (pane) {
              panesRef.current.delete(id)
              render(null, pane)
            }
            setPluginContainers((prev) => omitKey(prev, id))
            setPluginComponents((prev) => omitKey(prev, id))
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

  const hasPlugins =
    Object.values(pluginContainers).length > 0 &&
    Object.values(PluginComponents).length > 0
  const hasTitles =
    Object.values(titleContainers).length > 0 &&
    Object.values(TitleComponents).length > 0

  const customTrigger = config?.customTrigger
  const triggerPortal =
    triggerTarget && customTrigger ? (
      <Portal container={triggerTarget.el}>
        {typeof customTrigger === 'function'
          ? customTrigger(triggerTarget.el, triggerTarget.props)
          : customTrigger}
      </Portal>
    ) : null

  return (
    <>
      <div style={{ position: 'absolute' }} ref={devToolRef} />

      {hasPlugins
        ? Object.entries(pluginContainers).map(([key, pluginContainer]) => {
            const component = PluginComponents[key]
            return component ? (
              <Portal key={key} container={pluginContainer}>
                {component}
              </Portal>
            ) : null
          })
        : null}

      {hasTitles
        ? Object.entries(titleContainers).map(([key, titleContainer]) => {
            const component = TitleComponents[key]
            return component ? (
              <Portal key={key} container={titleContainer}>
                {component}
              </Portal>
            ) : null
          })
        : null}

      {triggerPortal}
    </>
  )
}
