/**
 * Where the devtools client in the browser connects to the event bus.
 */
export type DevtoolsConnection = {
  /**
   * The port the event bus listens on.
   */
  port: number
  /**
   * The host name the event bus is reached at.
   */
  host: string
  /**
   * Set this to `'https'` when the event bus is served over TLS.
   */
  protocol: 'http' | 'https'
}

let connection: DevtoolsConnection = {
  port: 4206,
  host: 'localhost',
  protocol: 'http',
}
let devtoolsFileId: string | null = null

/**
 * Stores the event bus connection for the whole process. The Rspack plugin sets it before
 * compiling, and again once the event bus is listening, as the port can differ from the configured
 * one.
 * @param c - The connection that replaces the current one.
 */
export const setDevtoolsConnection = (c: DevtoolsConnection) => {
  connection = c
}
/**
 * Returns the event bus connection.
 * @returns The last connection set, or `http://localhost:4206` if none was.
 */
export const getDevtoolsConnection = (): DevtoolsConnection => connection
/**
 * Remembers the file that plugins are added to when they are installed from the devtools.
 * @param id - The path of the file that imports the devtools, or `null` to forget it.
 */
export const setDevtoolsFileId = (id: string | null) => {
  devtoolsFileId = id
}
/**
 * Returns the file that plugins are added to when they are installed from the devtools.
 * @returns The path of the file, or `null` if no file importing the devtools has been seen.
 */
export const getDevtoolsFileId = (): string | null => devtoolsFileId

/**
 * Origin of the bundler dev server (e.g. rspack-dev-server). This is where the
 * `__tsd/*` middleware endpoints are mounted, and it is DISTINCT from the event
 * bus connection above (which the devtools client connects to on port 4206).
 * The dev-server origin is used to build the absolute `/__tsd/open-source` URL
 * baked into enhanced console logs and the SSR-side `/__tsd/console-pipe/server`
 * POST target.
 */
export type DevServerOrigin = {
  /**
   * The port the dev server listens on.
   */
  port: number
  /**
   * The host name the dev server is reached at.
   */
  host: string
  /**
   * Set this to `'https'` when the dev server uses TLS.
   */
  protocol: 'http' | 'https'
}
let devServerOrigin: DevServerOrigin | null = null
/**
 * Stores the dev server origin for the whole process. The Rspack plugin sets it from the config
 * first, and again with the port the dev server reports.
 * @param o - The origin that replaces the current one.
 */
export const setDevServerOrigin = (o: DevServerOrigin) => {
  devServerOrigin = o
}
/**
 * Returns the dev server origin.
 * @returns The last origin set, or `null` if none was.
 */
export const getDevServerOrigin = (): DevServerOrigin | null => devServerOrigin

let consolePipeUrl: string | null = null
/**
 * Stores the origin that receives the logs of the app's server runtime, for the whole process. The
 * Rspack plugin sets it when the dev server uses HTTPS.
 * @param url - The origin that replaces the current one, or `null` to use the dev server.
 */
export const setConsolePipeUrl = (url: string | null) => {
  consolePipeUrl = url
}
/**
 * Returns the origin that receives the logs of the app's server runtime.
 * @returns The last origin set, or `null` if the dev server receives them.
 */
export const getConsolePipeUrl = (): string | null => consolePipeUrl
