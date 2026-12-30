import { createRequire } from 'node:module'
import path from 'node:path'
import {
  TANSTACK_DEVTOOLS_PACKAGES,
  addSourceToJsx,
  detectDevtoolsFile,
  enhanceConsoleLog,
  generateConsolePipeCode,
  getConsolePipeUrl,
  getDevServerOrigin,
  getDevtoolsConnection,
  injectRuntimeBridge,
  removeDevtools,
  setDevtoolsFileId,
} from '@tanstack/devtools-bundler-core'
import type {
  ConsoleLevel,
  DevServerOrigin,
  DevtoolsConnection,
  TanStackDevtoolsConfig,
} from '@tanstack/devtools-bundler-core'

const EXCLUDE = /node_modules|\?raw|[\\/](dist|build)[\\/]/
const isServerTarget = (target: string) => /node|async-node/.test(target)

const toPosix = (file: string) => file.replace(/\\/g, '/')

// Rspack resolves workspace links to the real path, which has no package name in this repository
const EVENT_BUS_DIR = `${toPosix(
  path.dirname(
    createRequire(import.meta.url).resolve(
      '@tanstack/devtools-event-bus/package.json',
    ),
  ),
)}/`

const DEFAULT_LEVELS: Array<ConsoleLevel> = [
  'log',
  'warn',
  'error',
  'info',
  'debug',
]

/**
 * Checks if the event-bus connection has to be written into a module.
 * @param code - The code of the module.
 * @param id - The path of the module.
 * @returns `true` if a devtools or event-bus module contains a connection placeholder.
 */
function hasConnectionPlaceholder(code: string, id: string): boolean {
  // `id` is the loader's `resourcePath`, which on Windows uses native `\`
  // separators (rspack/webpack do not normalize it) -- normalize before the
  // substring check below so this gate isn't silently skipped on Windows.
  const posixId = toPosix(id)
  return (
    /__TANSTACK_DEVTOOLS_(?:PORT|HOST|PROTOCOL)__/.test(code) &&
    (posixId.includes('@tanstack/devtools') ||
      posixId.includes('@tanstack/event-bus') ||
      posixId.startsWith(EVENT_BUS_DIR))
  )
}

/**
 * What {@link runPipeline} needs to know about the build.
 */
export interface PipelineCtx {
  /**
   * The mode of the build. Most steps only run in `'development'`, and the devtools are only
   * removed in `'production'`.
   */
  mode: 'development' | 'production' | 'none'
  /**
   * The options passed to the plugin. Features that are not configured are enabled.
   */
  config: TanStackDevtoolsConfig
  /**
   * The event-bus connection (devtools client <-> event bus, default port 4206).
   * Used ONLY for `__TANSTACK_DEVTOOLS_*` placeholder replacement.
   */
  connection: DevtoolsConnection
  /**
   * The dev-server origin where the `__tsd/*` middleware endpoints are mounted.
   * Used for the `/__tsd/open-source` URL baked into enhanced logs and the
   * SSR-side `/__tsd/console-pipe/server` POST target. Falls back to
   * `connection` when absent (e.g. in unit tests).
   */
  devServer?: DevServerOrigin
  /**
   * The origin the SSR runtime posts its logs to instead of `devServer`, set when the dev server
   * uses HTTPS.
   */
  consolePipeUrl?: string
  /**
   * The Rspack `target`. Targets containing `node` count as a server, which gets the runtime
   * bridge.
   */
  target: string
  /**
   * Whether the module is the one that the plugin adds to every entry, which is replaced with the
   * console pipe.
   */
  isConsolePipeEntry?: boolean
}

/**
 * Runs the devtools transforms on a module. Remembers the module as the devtools file if it imports
 * the devtools in development.
 * @param code - The code of the module.
 * @param id - The path of the module, used to decide which transforms apply.
 * @param ctx - The build the module belongs to.
 * @returns The transformed code, or `code` itself if no transform applies. There is no source map.
 */
export function runPipeline(
  code: string,
  id: string,
  ctx: PipelineCtx,
): string {
  const { mode, config, connection, devServer, consolePipeUrl, target } = ctx
  const isDev = mode === 'development'
  const filePath = id.split('?')[0] ?? id
  const excluded = EXCLUDE.test(id)
  let result = code

  const injectEnabled = config.injectSource?.enabled ?? true
  const logsEnabled = config.enhancedLogs?.enabled ?? true
  const pipeEnabled = config.consolePiping?.enabled ?? true
  const removeEnabled = config.removeDevtoolsOnBuild ?? true
  const levels = config.consolePiping?.levels ?? DEFAULT_LEVELS

  // 1. source injection (dev, JSX/TSX, not excluded)
  // addSourceToJsx returns `{ code, map } | undefined` (verified against core).
  if (isDev && injectEnabled && !excluded && /\.[jt]sx$/.test(filePath)) {
    const injected = addSourceToJsx(result, id, config.injectSource?.ignore)
    if (injected) result = injected.code
  }

  // 2. enhanced console logs (dev, contains console., not excluded)
  // enhanceConsoleLog returns `{ code, map } | undefined` (verified against core).
  // The port and protocol here build the absolute `/__tsd/open-source` URL, which
  // is served by the DEV SERVER middleware — use the dev server, not the event bus.
  if (isDev && logsEnabled && !excluded && result.includes('console.')) {
    const enhanced = enhanceConsoleLog(
      result,
      id,
      devServer?.port ?? connection.port,
      devServer?.protocol ?? connection.protocol,
    )
    if (enhanced) result = enhanced.code
  }

  // 3. console pipe (dev, replaces the module that the plugin adds to every entry)
  if (isDev && pipeEnabled && ctx.isConsolePipeEntry) {
    // The SSR runtime POSTs to `${serverUrl}/__tsd/console-pipe/server`, an
    // endpoint mounted on the DEV SERVER — use the dev-server origin, not the
    // event bus. Falls back to the connection origin when absent (unit tests).
    const origin = devServer ?? connection
    const serverUrl =
      consolePipeUrl ?? `${origin.protocol}://${origin.host}:${origin.port}`
    result = generateConsolePipeCode(levels, serverUrl)
  }

  // 4. connection placeholder replacement (@tanstack/devtools|event-bus modules)
  if (hasConnectionPlaceholder(result, id)) {
    result = result
      .replace(/__TANSTACK_DEVTOOLS_PORT__/g, String(connection.port))
      .replace(/__TANSTACK_DEVTOOLS_HOST__/g, JSON.stringify(connection.host))
      .replace(
        /__TANSTACK_DEVTOOLS_PROTOCOL__/g,
        JSON.stringify(connection.protocol),
      )
  }

  // 5. runtime bridge (server target only; code-injection half — see parity caveat)
  // injectRuntimeBridge returns `string | undefined` (verified against core).
  if (isDev && !id.includes('?')) {
    const env = isServerTarget(target) ? 'server' : 'client'
    result = injectRuntimeBridge(result, id, env) ?? result
  }

  // 6. devtools file detection (records id for package-manager auto-injection)
  if (isDev && detectDevtoolsFile(result)) {
    setDevtoolsFileId(filePath)
  }

  // 7. remove devtools in production build
  // removeDevtools returns `{ code, map } | undefined` (verified against core).
  if (
    mode === 'production' &&
    removeEnabled &&
    !id.includes('node_modules') &&
    !id.includes('?raw') &&
    TANSTACK_DEVTOOLS_PACKAGES.some((pkg) => result.includes(pkg))
  ) {
    const transformed = removeDevtools(result, id)
    if (transformed) result = transformed.code
  }

  return result
}

/**
 * Transforms JavaScript and TypeScript modules as the webpack/Rspack loader that the plugin adds.
 * Runs {@link runPipeline} with the plugin options and the current connection.
 * @param source - The code of the module.
 * @returns The transformed code.
 */
export default function tanstackDevtoolsLoader(
  this: any,
  source: string,
): string {
  const opts = (this.getOptions?.() ?? {}) as {
    config?: TanStackDevtoolsConfig
    isConsolePipeEntry?: boolean
  }
  // The bus can get another port on every start, so a result that contains the
  // connection must not be restored from Rspack's persistent cache.
  if (hasConnectionPlaceholder(source, this.resourcePath)) {
    this.cacheable(false)
  }
  const target = String(this._compiler?.options?.target ?? 'web')
  const consolePipeUrl = getConsolePipeUrl() ?? undefined
  const result = runPipeline(source, this.resourcePath, {
    mode: this.mode ?? 'development',
    config: opts.config ?? {},
    connection: getDevtoolsConnection(),
    devServer: getDevServerOrigin() ?? undefined,
    consolePipeUrl,
    target,
    isConsolePipeEntry: opts.isConsolePipeEntry,
  })
  // The console pipe server gets another port in every process, so a result that
  // contains its URL must not be restored from Rspack's persistent cache.
  if (consolePipeUrl && result.includes(consolePipeUrl)) {
    this.cacheable(false)
  }
  return result
}
