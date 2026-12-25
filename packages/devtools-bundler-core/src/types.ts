import type { ServerEventBusConfig } from '@tanstack/devtools-event-bus/server'
import type { EditorConfig } from './editor'

/**
 * A console method that can be piped between the browser and the terminal.
 */
export type ConsoleLevel = 'log' | 'warn' | 'error' | 'info' | 'debug'

/**
 * The options shared by the Vite and Rspack plugins. All features are enabled by default.
 */
export type TanStackDevtoolsConfig = {
  /**
   * The editor that source files are opened in. By default `launch-editor` picks it, which looks
   * for a running editor.
   */
  editor?: EditorConfig
  /**
   * The options for the server event bus, which connects the devtools in the browser to the dev
   * server. In Vite, `host` is ignored in favor of `server.host`.
   */
  eventBusConfig?: ServerEventBusConfig & {
    /**
     * Set this to `false` to not start the server event bus.
     * @defaultValue true
     */
    enabled?: boolean
  }
  /**
   * The options for enhanced logging, which adds the source location to `console.log` and
   * `console.error` calls in development.
   */
  enhancedLogs?: {
    /**
     * Set this to `false` to disable enhanced logging.
     * @defaultValue true
     */
    enabled: boolean
  }
  /**
   * Set this to `false` to keep the devtools in the production build.
   * @defaultValue true
   */
  removeDevtoolsOnBuild?: boolean

  /**
   * Set this to `false` to hide some of the messages in the terminal: in Vite the files that
   * devtools were removed from, in Rspack the plugins being added and packages being bumped.
   * @defaultValue true
   */
  logging?: boolean
  /**
   * The options for source injection, which adds a `data-tsd-source` attribute to JSX elements in
   * development, so that the source inspector can open them in the editor.
   */
  injectSource?: {
    /**
     * Set this to `false` to disable source injection.
     * @defaultValue true
     */
    enabled: boolean
    /**
     * What to leave without the attribute, as glob strings or regular expressions.
     */
    ignore?: {
      /**
       * The files to skip. Paths inside the working directory are matched without it but with a
       * leading slash, such as `/src/app.tsx`.
       */
      files?: Array<string | RegExp>
      /**
       * The element names to skip, such as `div` or `Menu.Item`.
       */
      components?: Array<string | RegExp>
    }
  }
  /**
   * The options for console piping between client and server in development.
   * When enabled, console logs from the client will appear in the terminal,
   * and server logs will appear in the browser console.
   */
  consolePiping?: {
    /**
     * Set this to `false` to disable console piping.
     * @defaultValue true
     */
    enabled?: boolean
    /**
     * The console methods to pipe.
     * @defaultValue ['log', 'warn', 'error', 'info', 'debug']
     */
    levels?: Array<ConsoleLevel>
  }
}
