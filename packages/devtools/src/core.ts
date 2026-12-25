import { LIVE_CONFIG_KEYS, initialState } from './context/devtools-store'
import type { ClientEventBusConfig } from '@tanstack/devtools-event-bus/client'
import type {
  TanStackDevtoolsConfig,
  TanStackDevtoolsPlugin,
} from './context/devtools-context'
import type { LiveConfig } from './context/devtools-store'

/**
 * Options for {@link TanStackDevtoolsCore}.
 */
export interface TanStackDevtoolsInit {
  /**
   * The initial settings of the devtools. The user can change most of them in the settings panel.
   * They are saved in local storage once the user opens the devtools or changes something, and from
   * then on the saved settings win over the ones given here.
   *
   * The exceptions are `hideInAutomation`, which always comes from this config, and the
   * function-valued `customTrigger` and `openSourceUrl`, which are never saved and keep following
   * the config after mount.
   */
  config?: Partial<TanStackDevtoolsConfig>
  /**
   * The plugins to show in the devtools. Each one has a `render` function that receives the DOM
   * element to mount into.
   * @example
   * ```ts
   * const devtools = new TanStackDevtoolsCore({
   *   plugins: [
   *     {
   *       id: 'your-plugin-id',
   *       name: 'Your Plugin',
   *       render: (el) => {
   *         el.textContent = 'Hello from your plugin'
   *       },
   *     },
   *   ],
   * })
   * ```
   */
  plugins?: Array<TanStackDevtoolsPlugin>
  /**
   * Options for the client event bus that is started on mount. They are read by the constructor
   * only, so `setConfig` does not change them.
   */
  eventBusConfig?: ClientEventBusConfig
}

// Keeps only the keys present in `config`, so a key passed as `undefined`
// clears the setting and a key left out keeps it.
const pickLiveConfig = (
  config: Partial<TanStackDevtoolsConfig>,
): LiveConfig => {
  const liveConfig: LiveConfig = {}
  for (const key of LIVE_CONFIG_KEYS) {
    if (key in config) {
      Object.assign(liveConfig, { [key]: config[key] })
    }
  }
  return liveConfig
}

/**
 * The `TanStackDevtoolsCore` mounts the devtools into a page and keeps their plugins and config up
 * to date. It does not depend on a framework; the framework adapters are built on top of it.
 * @example
 * ```ts
 * const devtools = new TanStackDevtoolsCore({
 *   config: { position: 'bottom-left' },
 *   plugins: [
 *     {
 *       id: 'your-plugin-id',
 *       name: 'Your Plugin',
 *       render: (el) => {
 *         el.textContent = 'Hello from your plugin'
 *       },
 *     },
 *   ],
 * })
 *
 * devtools.mount(document.getElementById('devtools')!)
 * ```
 */
export class TanStackDevtoolsCore {
  #config: TanStackDevtoolsConfig = {
    ...initialState.settings,
  }
  #plugins: Array<TanStackDevtoolsPlugin> = []
  #state: 'mounted' | 'mounting' | 'unmounted' = 'unmounted'
  #mountAbortController?: AbortController
  #dispose?: () => void
  #eventBus?: { stop: () => void }
  #eventBusConfig: ClientEventBusConfig | undefined
  #setPlugins?: (plugins: Array<TanStackDevtoolsPlugin>) => void
  #setLiveConfig?: (config: LiveConfig) => void

  constructor(init: TanStackDevtoolsInit) {
    this.#plugins = init.plugins || []
    this.#eventBusConfig = init.eventBusConfig
    this.#config = {
      ...this.#config,
      ...init.config,
    }
  }

  /**
   * Starts the client event bus and renders the devtools. The code is loaded on demand, so they
   * appear some time after this returns. Does nothing when there is no `document`, such as on the
   * server.
   * @param el - The host element of the devtools. The trigger and the panel themselves are added to
   * `document.body`.
   * @throws {Error} If the devtools are already mounted or mounting.
   * @example
   * ```ts
   * devtools.mount(document.getElementById('devtools')!)
   * ```
   */
  mount<T extends HTMLElement>(el: T) {
    if (typeof document === 'undefined') return

    if (this.#state === 'mounted' || this.#state === 'mounting') {
      throw new Error('Devtools is already mounted')
    }
    this.#state = 'mounting'
    const { signal } = (this.#mountAbortController = new AbortController())

    import('./mount-impl')
      .then(({ mountDevtools }) => {
        if (signal.aborted) {
          return
        }

        const result = mountDevtools({
          el,
          plugins: this.#plugins,
          config: this.#config,
          eventBusConfig: this.#eventBusConfig,
          onSetPlugins: (setPlugins) => {
            this.#setPlugins = setPlugins
          },
          onSetLiveConfig: (setLiveConfig) => {
            this.#setLiveConfig = setLiveConfig
            // The setter arrives from an effect, so a `setConfig` that ran
            // since the shell read `config` has not reached the store yet.
            setLiveConfig(pickLiveConfig(this.#config))
          },
        })

        this.#dispose = result.dispose
        this.#eventBus = result.eventBus
        this.#state = 'mounted'
      })
      .catch((err) => {
        this.#state = 'unmounted'
        console.error('[TanStack Devtools] Failed to load:', err)
      })
  }

  /**
   * Removes the devtools from the page and stops the client event bus. If they are still loading,
   * the mount is canceled. The devtools can be mounted again afterwards.
   * @throws {Error} If the devtools are not mounted.
   * @example
   * ```ts
   * devtools.unmount()
   * ```
   */
  unmount() {
    if (this.#state === 'unmounted') {
      throw new Error('Devtools is not mounted')
    }
    try {
      try {
        this.#mountAbortController?.abort()
        this.#eventBus?.stop()
      } finally {
        this.#dispose?.()
      }
    } finally {
      // A later mount can be aborted before it installs its own callbacks.
      this.#mountAbortController = undefined
      this.#eventBus = undefined
      this.#dispose = undefined
      this.#setPlugins = undefined
      this.#setLiveConfig = undefined
      this.#state = 'unmounted'
    }
  }

  /**
   * Updates the options given to the constructor.
   *
   * - `plugins` replaces the whole list, also while the devtools are mounted. The panes of plugins
   *   that are no longer in it are closed.
   * - `config` is merged into the current config. While the devtools are mounted, only the
   *   function-valued `customTrigger` and `openSourceUrl` change them: a key passed as `undefined`
   *   clears it, a key left out keeps its value. The other settings are only read on mount, so they
   *   take effect the next time the devtools are mounted, and only if there is no saved value. The
   *   saved value of `hideInAutomation` is always ignored.
   * - `eventBusConfig` is ignored, since it is read by the constructor only.
   * @param init - The options to update.
   * @example
   * ```ts
   * devtools.setConfig({
   *   config: {
   *     openSourceUrl: (source) => `/api/open-editor?at=${encodeURIComponent(source)}`,
   *   },
   * })
   * ```
   */
  setConfig({ config, plugins }: Partial<TanStackDevtoolsInit>) {
    this.#config = {
      ...this.#config,
      ...config,
    }
    if (config && this.#state === 'mounted' && this.#setLiveConfig) {
      this.#setLiveConfig(pickLiveConfig(config))
    }
    if (plugins) {
      this.#plugins = plugins
      // Update the reactive store if mounted
      if (this.#state === 'mounted' && this.#setPlugins) {
        this.#setPlugins(plugins)
      }
    }
  }
}

export type { ClientEventBusConfig }
