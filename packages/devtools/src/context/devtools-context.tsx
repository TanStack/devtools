import {
  createComponent,
  createContext,
  createEffect,
  createStore,
  reconcile,
  untrack,
} from 'solid-js'
import { getDefaultActivePlugins } from '../utils/get-default-active-plugins'
import {
  closeTab,
  flattenTabs,
  repairLayout,
  singleGroup,
} from '../utils/layout-tree'
import { tryParseJson } from '../utils/sanitize'
import {
  TANSTACK_DEVTOOLS_SETTINGS,
  TANSTACK_DEVTOOLS_STATE,
  getStorageItem,
  setStorageItem,
} from '../utils/storage'
import { initialState } from './devtools-store'
import type { JSX } from '@solidjs/web'
import type {
  DevtoolsStore,
  LiveConfig,
  TanStackDevtoolsTheme,
} from './devtools-store'

/**
 * The props passed to the `render` and `name` functions of a plugin.
 */
export interface TanStackDevtoolsPluginProps {
  /**
   * The current color theme of the devtools, for the plugin to match.
   */
  theme: TanStackDevtoolsTheme
  /**
   * Whether the devtools panel is open. A plugin stays mounted while the panel is closed, so it can
   * use this to pause its work.
   */
  devtoolsOpen: boolean
  /**
   * Whether the plugin's pane is the one shown in the devtools: its tab is the
   * one shown in its group, and the plugins are shown rather than another
   * destination such as Settings or the Marketplace. Both hide the pane without
   * unmounting it, so `render` is called again with `false`. It does not
   * reflect `devtoolsOpen`: closing the devtools leaves it as it is.
   *
   * Passed to `render` only, not to a `name` function. `undefined` means the
   * caller does not know, so treat it as visible.
   */
  visible?: boolean
}
/**
 * A plugin shown in the devtools. It appears in the plugin strip until it is opened, and then has a
 * pane of its own.
 */
export interface TanStackDevtoolsPlugin {
  /**
   * The name shown in the devtools. A string is used as is. A function renders the title into the
   * given heading in the plugin strip, and is called again when the theme or the open state
   * changes. The tab of an open pane cannot use a function, so it shows the `id` instead.
   * @example
   * ```ts
   * const plugin: TanStackDevtoolsPlugin = {
   *   name: 'Your Plugin',
   *   render: () => {},
   * }
   * ```
   * @example
   * ```ts
   * const plugin: TanStackDevtoolsPlugin = {
   *   name: (el) => {
   *     el.innerText = 'Your Plugin Name'
   *   },
   *   render: () => {},
   * }
   * ```
   */
  name:
    | string
    | ((el: HTMLHeadingElement, props: TanStackDevtoolsPluginProps) => void)
  /**
   * The unique ID of the plugin, which local storage uses to remember its pane. If omitted, it is
   * made from the name and the index of the plugin, or from the index alone if `name` is a
   * function, so it changes when the plugins are reordered.
   */
  id?: string
  /**
   * Set this to `true` to open the plugin on load when no plugin is open. At most 18 plugins are
   * opened this way. If there is only one plugin, it is opened regardless.
   * @defaultValue false
   */
  defaultOpen?: boolean
  /**
   * Renders the plugin into its pane. It is called when the pane opens, and again with the same
   * element when the props change or other plugins open or close, so it must not add its content
   * twice.
   * @param el - The mount element for the plugin.
   * @param props - The theme and the visibility of the plugin.
   * @example
   * ```ts
   * const plugin: TanStackDevtoolsPlugin = {
   *   name: 'Your Plugin',
   *   render: (el) => {
   *     el.innerHTML = '<h1>Your Plugin</h1>'
   *   },
   * }
   * ```
   */
  render: (el: HTMLDivElement, props: TanStackDevtoolsPluginProps) => void
  /**
   * Called when the plugin strip removes this title heading, including when the pane opens.
   */
  destroyTitle?: (heading: HTMLHeadingElement) => void
  /**
   * Called with the plugin ID when its pane closes, before the mount element is removed. This
   * includes removing the plugin and unmounting the devtools, but not hiding the pane behind
   * another tab.
   */
  destroy?: (pluginId: string) => void
}
/**
 * Holds the store of the devtools and the functions that update it. {@link DevtoolsProvider}
 * provides it.
 */
export const DevtoolsContext = createContext<{
  store: DevtoolsStore
  setStore: (
    updater: (prev: DevtoolsStore) => DevtoolsStore | Partial<DevtoolsStore>,
  ) => void
  /**
   * Replaces the whole layout tree and saves it.
   *
   * Needed because a Solid store *merges* object nodes rather than replacing them: writing the
   * layout through `setStore` leaves behind keys the old shape had and the new one does not.
   * Closing one of three panes would keep the third child, so the layout never collapsed and the
   * surviving pane never grew.
   */
  replaceLayout: (next: DevtoolsStore['state']['layout']) => void
  /**
   * Where the Plugins strip hands a drag over to the workspace.
   *
   * A mutable holder on the context rather than a module-level variable: this
   * package ships several bundles, so two components can end up holding different
   * copies of the same module and never see each other's writes. The context is
   * the one thing they are guaranteed to share.
   *
   * A direct call, not a signal — an effect reacting to a signal runs a microtask
   * later and every pointer move until then is lost.
   */
  paneDragBridge: {
    handler:
      | ((pluginId: string, point: { x: number; y: number }) => void)
      | null
  }
}>()

interface ContextProps {
  children: JSX.Element
  plugins?: Array<TanStackDevtoolsPlugin>
  config?: TanStackDevtoolsConfig
  onSetPlugins?: (
    setPlugins: (plugins: Array<TanStackDevtoolsPlugin>) => void,
  ) => void
  onSetLiveConfig?: (setLiveConfig: (config: LiveConfig) => void) => void
}

const SETTINGS_KEYS = new Set(Object.keys(initialState.settings))

const getSettings = () => {
  const settingsString = getStorageItem(TANSTACK_DEVTOOLS_SETTINGS)
  const settings = tryParseJson<DevtoolsStore['settings']>(settingsString)
  // Keep only known settings keys. Older versions saved the whole init object
  // (`plugins`, `config`, `eventBusConfig`) here; dropping them on load also
  // drops them from the next save, which writes the store's settings back.
  return Object.fromEntries(
    Object.entries(settings ?? {}).filter(([key]) => SETTINGS_KEYS.has(key)),
  ) as Partial<DevtoolsStore['settings']>
}

const generatePluginId = (plugin: TanStackDevtoolsPlugin, index: number) => {
  // if set by user, return the plugin id
  if (plugin.id) {
    return plugin.id
  }
  if (typeof plugin.name === 'string') {
    // if name is a string, use it to generate an id. Every run of whitespace
    // becomes a dash, since Vue's `Teleport` finds the plugin's container by
    // an `#id` selector, which a space would break.
    return `${plugin.name.toLowerCase().replace(/\s+/g, '-')}-${index}`
  }
  // Name is JSX? return the index as a string
  return index.toString()
}

/**
 * Reads the saved state from local storage and repairs its layout, which drops plugins that no
 * longer exist. If the repair changed anything, the state is written back.
 * @param plugins - The plugins the devtools were given. Their IDs are the only ones kept in the
 * layout.
 * @returns The saved state, or `undefined` if there is none or it is not valid JSON.
 */
export function getStateFromLocalStorage(
  plugins: Array<TanStackDevtoolsPlugin> | undefined,
) {
  const existingStateString = getStorageItem(TANSTACK_DEVTOOLS_STATE)
  const existingState = tryParseJson<
    DevtoolsStore['state'] & { activePlugins?: Array<string> }
  >(existingStateString)
  const pluginIds =
    plugins?.map((plugin, i) => generatePluginId(plugin, i)) || []

  if (existingState) {
    const known = new Set(pluginIds)
    const before = JSON.stringify(existingState.layout ?? null)
    // State written before the workspace became a tree only knows which plugins
    // were open, not how they were arranged, so it reopens as a single group in
    // the stored order.
    const raw =
      existingState.layout ?? singleGroup(existingState.activePlugins ?? [])
    // Never throws: an unknown plugin id, a malformed tree, or a hand-edited
    // entry costs the arrangement at worst, but must not stop the panel opening.
    existingState.layout = repairLayout(raw, known)
    delete existingState.activePlugins

    if (JSON.stringify(existingState.layout ?? null) !== before) {
      setStorageItem(TANSTACK_DEVTOOLS_STATE, JSON.stringify(existingState))
    }
  }

  return existingState
}

/**
 * Builds the initial store from local storage, the config and the defaults, in that order of
 * priority. `hideInAutomation` is the exception: a saved value is ignored. If no plugin is open,
 * the ones from `getDefaultActivePlugins` are opened.
 * @param config - The config the devtools were given.
 * @param plugins - The plugins the devtools were given. Those without an `id` get a generated one.
 * @returns The initial value of the store.
 */
export const getExistingStateFromStorage = (
  config?: TanStackDevtoolsConfig,
  plugins?: Array<TanStackDevtoolsPlugin>,
) => {
  const existingState = getStateFromLocalStorage(plugins)
  const settings = getSettings()

  const pluginsWithIds =
    plugins?.map((plugin, i) => {
      const id = generatePluginId(plugin, i)
      return {
        ...plugin,
        id,
      }
    }) || []

  // If nothing was open, seed from plugins with defaultOpen: true, or activate
  // a lone plugin automatically.
  let layout = existingState?.layout ?? null

  const shouldFillWithDefaultOpenPlugins =
    flattenTabs(layout).length === 0 && pluginsWithIds.length > 0
  if (shouldFillWithDefaultOpenPlugins) {
    layout = singleGroup(getDefaultActivePlugins(pluginsWithIds))
  }

  const state: DevtoolsStore = {
    ...initialState,
    plugins: pluginsWithIds,
    state: {
      ...initialState.state,
      ...existingState,
      layout,
    },
    settings: {
      ...initialState.settings,
      ...config,
      ...settings,
      // Not in the settings tab, so the config wins over a stored value.
      hideInAutomation:
        config?.hideInAutomation ?? initialState.settings.hideInAutomation,
    },
  }
  return state
}

/**
 * The settings of the devtools, passed as `config` in {@link TanStackDevtoolsInit}.
 */
export type TanStackDevtoolsConfig = DevtoolsStore['settings']

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * Creates the devtools store from local storage and the given config, and provides it to its
 * children. Writes through the context's `setStore` and `replaceLayout` are saved in local storage.
 * @param props - The children, the initial `plugins` and `config`, and the callbacks that receive
 * the functions for updating them later.
 * @returns The children, wrapped in the {@link DevtoolsContext} provider.
 */
export const DevtoolsProvider = (props: ContextProps) => {
  // `config` and `plugins` are plain values here (initial settings; plugins
  // update through `onSetPlugins`, live config keys through `onSetLiveConfig`).
  const initial = untrack(() =>
    getExistingStateFromStorage(props.config, props.plugins),
  )
  const [store, setStore] = createStore(initial)

  setStorageItem(TANSTACK_DEVTOOLS_STATE, JSON.stringify(initial.state))

  // Provide a way for the core to update plugins reactively
  const updatePlugins = (newPlugins: Array<TanStackDevtoolsPlugin>) => {
    const pluginsWithIds = newPlugins.map((plugin, i) => {
      const id = generatePluginId(plugin, i)
      return {
        ...plugin,
        id,
      }
    })

    // Close the panes of plugins that are gone, the same as closing their tabs,
    // so the workspace tears them down and the saved layout forgets them.
    const known = new Set(pluginsWithIds.map((plugin) => plugin.id))
    const current = store.state.layout
    const layout = flattenTabs(current)
      .filter((id) => !known.has(id))
      .reduce((tree, id) => closeTab(tree, id), current)
    if (layout !== current) value.replaceLayout(layout)

    setStore((draft) => {
      draft.plugins = pluginsWithIds
    })
  }

  // Call the callback to give core access to updatePlugins
  createEffect(
    () => props.onSetPlugins,
    (onSetPlugins) => onSetPlugins?.(updatePlugins),
  )

  // Writes the store directly rather than through `value.setStore`, which
  // would save every current setting to local storage along the way. The core
  // passes only the keys it was given, so an `undefined` one clears the setting.
  const updateLiveConfig = (config: LiveConfig) => {
    setStore((draft) => {
      Object.assign(draft.settings, config)
    })
  }

  createEffect(
    () => props.onSetLiveConfig,
    (onSetLiveConfig) => onSetLiveConfig?.(updateLiveConfig),
  )

  const value = {
    store,
    paneDragBridge: { handler: null },
    setStore: (
      updater: (prev: DevtoolsStore) => DevtoolsStore | Partial<DevtoolsStore>,
    ) => {
      const newState = updater(store)
      const { settings, state: internalState } = newState
      // Save only the sections the updater returned, merged the same way as
      // the store below, so a partial result keeps the other saved values.
      if (settings) {
        setStorageItem(
          TANSTACK_DEVTOOLS_SETTINGS,
          JSON.stringify({ ...store.settings, ...settings }),
        )
      }
      if (internalState) {
        setStorageItem(
          TANSTACK_DEVTOOLS_STATE,
          JSON.stringify({ ...store.state, ...internalState }),
        )
      }
      // Callers hand back spread copies of `settings`/`state`. Write their
      // leaves into the existing nodes so only readers of a changed key re-run.
      setStore((draft) => {
        for (const key of Object.keys(newState) as Array<keyof DevtoolsStore>) {
          const next = newState[key]
          const current = draft[key]
          if (isRecord(next) && isRecord(current)) Object.assign(current, next)
          else Object.assign(draft, { [key]: next })
        }
      })
    },
    replaceLayout: (next: DevtoolsStore['state']['layout']) => {
      // `reconcile`, not a plain write. A Solid store merges one object node into
      // another, so writing the new tree over the old one keeps whatever keys and
      // children the old shape had — closing one of three panes left the third
      // child behind and the layout never collapsed. Clearing to `null` first
      // would fix that but empties the layout for an instant, which tears every
      // plugin down and rebuilds it. `reconcile` diffs in one step, shrinking
      // arrays and dropping absent keys, with no empty state in between.
      setStore((draft) => {
        if (next === null || draft.state.layout === null) {
          draft.state.layout = next
        } else {
          reconcile(next, null)(draft.state.layout)
        }
      })
      // The store write above is not committed yet, so save `next` directly.
      setStorageItem(
        TANSTACK_DEVTOOLS_STATE,
        JSON.stringify({ ...store.state, layout: next }),
      )
    },
  }

  return createComponent(DevtoolsContext, {
    value,
    get children() {
      return props.children
    },
  })
}
