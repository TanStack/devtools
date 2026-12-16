import { LIVE_CONFIG_KEYS, initialState } from './context/devtools-store'
import type { ClientEventBusConfig } from '@tanstack/devtools-event-bus/client'
import type {
  TanStackDevtoolsConfig,
  TanStackDevtoolsPlugin,
} from './context/devtools-context'
import type { LiveConfig } from './context/devtools-store'

export interface TanStackDevtoolsInit {
  /**
   * Configuration for the devtools shell. These configuration options are used to set the
   * initial state of the devtools when it is started for the first time. Afterwards,
   * the settings are persisted in local storage and changed through the settings panel.
   *
   * The function-valued options, `customTrigger` and `openSourceUrl`, are never
   * persisted, so they keep following the config after mount.
   */
  config?: Partial<TanStackDevtoolsConfig>
  /**
   * Array of plugins to be used in the devtools.
   * Each plugin has a `render` function that gives you the dom node to mount into
   *
   * Example:
   * ```ts
   *  const devtools = new TanStackDevtoolsCore({
   *    plugins: [
   *      {
   *        id: "your-plugin-id",
   *        name: "Your Plugin",
   *        render: (el) => {
   *          // Your render logic here
   *        },
   *      },
   *    ],
   *  })
   * ```
   */
  plugins?: Array<TanStackDevtoolsPlugin>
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
   * Update the init options. `plugins` also updates a mounted shell. Of
   * `config`, only the function-valued `customTrigger` and `openSourceUrl`
   * update a mounted shell: a key passed as `undefined` clears it, a key left
   * out keeps its value. The other `config` settings are persisted in local
   * storage, so they only take effect if the devtools have not mounted yet.
   * `eventBusConfig` is read from the constructor only.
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
