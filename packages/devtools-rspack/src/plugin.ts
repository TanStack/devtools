import { createRequire } from 'node:module'
import { isIPv6 } from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  DEFAULT_EDITOR_CONFIG,
  addPluginToDevtools,
  connectConsolePipeServer,
  emitOutdatedDeps,
  getDevServerOrigin,
  getDevtoolsFileId,
  getNamedOrigins,
  handleDevToolsRequest,
  handleOpenSource,
  injectPluginIntoFile,
  installPackage,
  mergeAllowedHosts,
  readPackageJson,
  setConsolePipeUrl,
  setDevServerOrigin,
  setDevtoolsConnection,
  stripEnhancedLogPrefix,
} from '@tanstack/devtools-bundler-core'
import { devtoolsEventClient } from '@tanstack/devtools-client'
import { ServerEventBus } from '@tanstack/devtools-event-bus/server'
import chalk from 'chalk'
import { limitToThisMachine } from './local-server'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type {
  ConsoleLevel,
  DevtoolsConnection,
  EditorConfig,
  TanStackDevtoolsConfig,
} from '@tanstack/devtools-bundler-core'
import type {
  AccessPolicy,
  HttpServerLike,
} from '@tanstack/devtools-event-bus/server'

const require = createRequire(import.meta.url)
const DIRNAME = path.dirname(fileURLToPath(import.meta.url))
const DEFAULT_LEVELS: Array<ConsoleLevel> = [
  'log',
  'warn',
  'error',
  'info',
  'debug',
]
const PLUGIN = '@tanstack/devtools-rspack'
const DEFAULT_DEV_SERVER_PORT = 8080
// Looking up the host can take long, so compilations only wait this long for the bus.
const BUS_START_TIMEOUT = 1000

// Settles once the connection holds the bound port. Shared by all compilers, as
// the dev server only calls the `setupMiddlewares` of one of them.
let busReady: Promise<unknown> = Promise.resolve()

// Settles once the server that receives the logs of the app's server runtime
// listens. Shared by all compilers, like `busReady`.
let consolePipeReady: Promise<void> = Promise.resolve()

/**
 * Resolves an emitted module next to the plugin, such as the loader. At runtime
 * the plugin executes from `dist/esm/plugin.js` and the loader ships as
 * `dist/esm/loader.js`. During unit tests it runs from `src/plugin.ts` and the
 * sibling is `src/loader.ts`. Try the candidates in order; fall back to the
 * expected built path so the injected rule still carries a `loader` string even
 * before the package is built.
 * @param name - The file name of the module, without its extension.
 * @returns The absolute path of the module.
 */
function resolveSiblingPath(name: string): string {
  for (const extension of ['js', 'cjs', 'mjs', 'ts']) {
    try {
      return require.resolve(path.join(DIRNAME, `${name}.${extension}`))
    } catch {
      // try next candidate
    }
  }
  return path.join(DIRNAME, `${name}.js`)
}

/**
 * Reads the host that the dev server's own client connects to. The dev server allows it in addition
 * to `allowedHosts`.
 * @param client - The `client` option of the dev server. Its `webSocketURL` is a URL or an object.
 * @returns The host name, or `undefined` if none is set.
 */
function getWebSocketHost(client: any): string | undefined {
  const webSocketURL = client?.webSocketURL
  if (typeof webSocketURL !== 'string') return webSocketURL?.hostname
  try {
    return new URL(webSocketURL).hostname
  } catch {
    return undefined
  }
}

/**
 * Picks the host at which the browser reaches the dev server.
 * @param host - The `host` option of the dev server, with names like `local-ip` already resolved.
 * @returns The host for a URL. This is `localhost` if the dev server listens on all interfaces.
 */
function getReachableHost(host: string | undefined): string {
  if (!host || host === '0.0.0.0' || host === '::') return 'localhost'
  return isIPv6(host) ? `[${host}]` : host
}

/**
 * The `TanStackDevtoolsRspackPlugin` adds the devtools loader to a compiler and, in development,
 * connects the devtools to its dev server. The `devtools` function creates one.
 */
export class TanStackDevtoolsRspackPlugin {
  private args: TanStackDevtoolsConfig
  constructor(args?: TanStackDevtoolsConfig) {
    this.args = args ?? {}
  }

  /**
   * Changes the options of the compiler: adds the loader rules, and in development wraps
   * `devServer.setupMiddlewares`, which starts the event bus when the dev server calls it. Called
   * by Rspack.
   * @param compiler - The compiler to change. Its `mode` decides whether this is development.
   */
  apply(compiler: any) {
    const args = this.args
    const isDev = compiler.options.mode === 'development'
    const logging = args.logging ?? true

    // 1. inject the loader for every js/ts/jsx/tsx module. Injected in BOTH modes:
    //    production still needs the remove-devtools transform.
    const loaderPath = resolveSiblingPath('loader')
    compiler.options.module = compiler.options.module ?? { rules: [] }
    compiler.options.module.rules = compiler.options.module.rules ?? []
    compiler.options.module.rules.push({
      test: /\.[cm]?[jt]sx?$/,
      exclude: /node_modules/,
      enforce: 'pre',
      use: [{ loader: loaderPath, options: { config: args } }],
    })

    // 1b. ALSO process the `@tanstack/devtools*` / `@tanstack/event-bus*`
    //     packages when THEY resolve under `node_modules` (the common case for
    //     real consumers, as opposed to this repo's own workspace symlinks).
    //     The general rule above excludes all of `node_modules`, so without
    //     this second, narrowly-scoped rule the `__TANSTACK_DEVTOOLS_*`
    //     connection placeholders (step 4 of `runPipeline`) and the
    //     runtime-bridge injection (step 5) would never run on that code,
    //     breaking a custom `eventBusConfig.port` / host / protocol for any
    //     consumer whose install resolves these packages under
    //     `node_modules` (flat npm/yarn installs, or pnpm's nested
    //     `.pnpm/<pkg>/node_modules/<pkg>` virtual-store layout). Note this
    //     rule has NO `exclude`. Within `runPipeline`, steps 4 (connection
    //     placeholders) and 5 (runtime-bridge injection) are the only ones that
    //     produce an effect here; step 6 (`detectDevtoolsFile`) also runs but
    //     no-ops on these built package files, while steps 1-3 are
    //     excluded-gated (skipped for `node_modules`) and step 7 is
    //     production-only.
    compiler.options.module.rules.push({
      test: /\.[cm]?jsx?$/,
      include:
        /node_modules[\\/](\.pnpm[\\/][^\\/]+[\\/]node_modules[\\/])?@tanstack[\\/](devtools|event-bus)/,
      enforce: 'pre',
      use: [{ loader: loaderPath, options: { config: args } }],
    })

    // Server features are dev-only.
    if (!isDev) return

    // Runs the console pipe before each entry of the app, on the client and on
    // the server. An entry without a name is added to all others.
    if (args.consolePiping?.enabled ?? true) {
      const entry = resolveSiblingPath('console-pipe-entry')
      compiler.options.module.rules.push({
        include: entry,
        use: [
          {
            loader: loaderPath,
            options: { config: args, isConsolePipeEntry: true },
          },
        ],
      })
      new compiler.webpack.EntryPlugin(compiler.context, entry, {
        name: undefined,
      }).apply(compiler)
    }

    // Record the dev-server origin early so it is available even before the
    // first `setupMiddlewares` call. The `__tsd/*` endpoints are mounted on the
    // dev server, so enhanced-log / SSR-console-pipe URLs must target IT (not the
    // event bus). Refined with the real port and protocol once the dev server is
    // known.
    setDevServerOrigin({
      port: compiler.options.devServer?.port ?? DEFAULT_DEV_SERVER_PORT,
      host: 'localhost',
      protocol: 'http',
    })

    // The loader writes the dev-server protocol and port into user modules, so
    // modules cached for another origin must not be restored from Rspack's
    // persistent cache. Rspack reads the cache version after the first
    // `beforeCompile`, when `setupMiddlewares` has already recorded the real
    // protocol and port.
    compiler.hooks.beforeCompile.tap(PLUGIN, () => {
      const cache = compiler.options.experiments?.cache
      if (cache?.type !== 'persistent') return
      const origin = getDevServerOrigin()
      const suffix = `|${PLUGIN}:${origin?.protocol}:${origin?.port}`
      if (!cache.version.endsWith(suffix)) cache.version += suffix
    })

    const serverBusEnabled = args.eventBusConfig?.enabled ?? true
    const consolePipeEnabled = args.consolePiping?.enabled ?? true
    const levels = args.consolePiping?.levels ?? DEFAULT_LEVELS
    const editor: EditorConfig = args.editor ?? DEFAULT_EDITOR_CONFIG

    // Resolve the event-bus connection (devtools client <-> event bus).
    // `host` honors a user-supplied `eventBusConfig.host` and is NOT hardcoded.
    // Protocol is 'http' until the dev server is known: the bus is a standalone
    // plain-http server on localhost, unless the dev server uses HTTPS. Then it
    // piggybacks on the dev server, as with Vite, because Safari blocks plain-http
    // connections from https pages, even to localhost.
    const preferredPort = args.eventBusConfig?.port ?? 4206
    const busHost = args.eventBusConfig?.host ?? 'localhost'

    // Vite `await`s the bound port before any transform runs; rspack's `apply`
    // is synchronous and cannot await, so record the connection EAGERLY (before
    // any compilation transform reads it via `getDevtoolsConnection`) with the
    // preferred port/host. The actual bound port is refined once `bus.start()`
    // resolves (covers EADDRINUSE). Rspack starts the first compilation after
    // `setupMiddlewares` ran, so `beforeCompile` can wait for that port.
    if (serverBusEnabled) {
      setDevtoolsConnection({
        port: preferredPort,
        host: busHost,
        protocol: 'http',
      })
      compiler.hooks.beforeCompile.tapPromise(PLUGIN, () => busReady)
    }

    // Seed the shared in-process event target BEFORE any `devtoolsEventClient`
    // listeners are registered. In Node there is no `window`, so the client
    // falls back to `globalThis.__TANSTACK_EVENT_TARGET__`; if that is still
    // unset when `wirePackageManager` runs, each `.on()` binds to a throwaway
    // `EventTarget` and never receives the events the (later-constructed)
    // `ServerEventBus` dispatches — which is why the marketplace never gets a
    // `package-json-read` reply. The bus constructor reuses an existing global
    // target, so seeding it here makes client + bus share one target.
    if (serverBusEnabled && !globalThis.__TANSTACK_EVENT_TARGET__) {
      globalThis.__TANSTACK_EVENT_TARGET__ = new EventTarget()
    }

    // 2. wire package-manager + package.json events (Vite event-client-setup analog).
    //    We're already past the `if (!isDev) return` guard above, so only the CI
    //    check is needed here — gating on `process.env.NODE_ENV` instead was the
    //    bug: it isn't set to 'development' yet at `apply()` time under
    //    `rspack serve`, so the marketplace wiring was silently skipped.
    //    Guarded like Vite's `event-client-setup` sub-plugin so CI runs don't
    //    trigger `emitOutdatedDeps()` (which may spawn a package-manager subprocess).
    if (!process.env.CI) {
      this.wirePackageManager(compiler, logging)
    }

    // 3. mount __tsd/* endpoints on the dev server (Vite custom-server analog).
    //    The event bus is started lazily here (rather than in `apply`) so unit
    //    tests that never boot a dev server don't open real sockets.
    const prev = compiler.options.devServer?.setupMiddlewares
    compiler.options.devServer = compiler.options.devServer ?? {}

    const openInEditor: EditorConfig['open'] = async (
      filePath,
      lineNum,
      columnNum,
    ) => {
      if (!filePath) return
      await editor.open(filePath, lineNum, columnNum)
    }

    const originalConsole = Object.fromEntries(
      levels.map((l) => [l, console[l].bind(console)]),
    ) as Partial<Record<ConsoleLevel, typeof console.log>>

    const sseClients: Array<{ res: ServerResponse; id: number }> = []
    let sseClientId = 0
    // The server the bus was started for, or `null` for a standalone bus
    let busStartedFor: HttpServerLike | null | undefined

    const onServerConsolePipe = (entries: Array<any>) => {
      try {
        const data = JSON.stringify({
          entries: entries.map((e) => ({
            level: e.level,
            args: e.args,
            source: 'server',
            timestamp: e.timestamp || Date.now(),
          })),
        })
        for (const client of sseClients) {
          client.res.write(`data: ${data}\n\n`)
        }
      } catch {
        // swallow serialization / write errors
      }
    }

    // The loader writes the URL of the console pipe server into the entry files.
    // Rspack starts the first compilation after `setupMiddlewares` ran, so this
    // can wait until that URL is known.
    compiler.hooks.beforeCompile.tapPromise(PLUGIN, () => consolePipeReady)

    // The console pipe server outlives the dev server, so only stay connected
    // while watching. The dev server can stop before the connection is there.
    let consolePipe: ReturnType<typeof connectConsolePipeServer> | null = null
    compiler.hooks.watchClose?.tap(PLUGIN, () => {
      void consolePipe?.then((connection) => connection?.disconnect())
      consolePipe = null
    })

    compiler.options.devServer.setupMiddlewares = (
      middlewares: Array<any>,
      server: any,
    ) => {
      // Refine the dev-server origin with the real, resolved port and protocol.
      const devServerPort =
        server?.options?.port ??
        compiler.options.devServer?.port ??
        DEFAULT_DEV_SERVER_PORT
      setDevServerOrigin({
        port: devServerPort,
        host: 'localhost',
        protocol: server?.isTlsServer ? 'https' : 'http',
      })

      // The app's server runtime may not trust the certificate of the dev server,
      // so with HTTPS it posts its logs to a local HTTP server.
      setConsolePipeUrl(null)
      consolePipeReady = Promise.resolve()
      if (consolePipeEnabled && server?.isTlsServer) {
        consolePipe = connectConsolePipeServer(onServerConsolePipe)
        const ready = consolePipe.then((connection) => {
          // Another dev server may have been set up in the meantime.
          if (connection && consolePipeReady === ready) {
            setConsolePipeUrl(connection.url)
          }
        })
        consolePipeReady = ready
      }

      const {
        allowedHosts,
        client,
        host: devServerHost,
      } = server?.options ?? compiler.options.devServer ?? {}
      const hosts = [
        args.eventBusConfig?.allowedHosts,
        // 'auto', the default, only allows `host` and the host of `client.webSocketURL`
        allowedHosts === 'all' || (allowedHosts !== 'auto' && allowedHosts),
        devServerHost,
        getWebSocketHost(client),
      ]
      // For the event bus and the `__tsd` endpoints, which run before the host
      // check of the dev server
      const accessPolicy: AccessPolicy = {
        host: busHost,
        allowedHosts: mergeAllowedHosts(...hosts),
        allowedOrigins: [
          ...(args.eventBusConfig?.allowedOrigins ?? []),
          ...getNamedOrigins(...hosts),
        ],
      }

      // The dev server creates its server before it calls this, but only listens
      // afterwards. With `ipc` it has no port that a browser could connect to.
      const tlsServer: HttpServerLike | null =
        serverBusEnabled && server?.isTlsServer && !server.options?.ipc
          ? (server.server ?? null)
          : null

      // Start the event bus once per server (deferred here rather than in `apply`
      // so unit tests that never boot a dev server don't open real sockets). The
      // connection was already set eagerly in the dev block above; here we
      // refine it to the actual bound port and surface any start failure. A bus on
      // the dev server stops with it, so a restart needs another one.
      if (serverBusEnabled && busStartedFor !== tlsServer) {
        busStartedFor = tlsServer
        const connection: DevtoolsConnection = tlsServer
          ? {
              port: Number(devServerPort),
              host:
                args.eventBusConfig?.host ?? getReachableHost(devServerHost),
              protocol: 'https',
            }
          : { port: preferredPort, host: busHost, protocol: 'http' }
        setDevtoolsConnection(connection)
        const bus = new ServerEventBus({
          ...args.eventBusConfig,
          ...accessPolicy,
          port: connection.port,
          ...(tlsServer ? { httpServer: limitToThisMachine(tlsServer) } : {}),
        })
        // The dev server only knows its port once it listens, which is after start()
        const devServerListens =
          tlsServer &&
          new Promise<number>((resolve) =>
            tlsServer.on('listening', () => {
              const address = tlsServer.address()
              resolve(
                address && typeof address === 'object'
                  ? address.port
                  : connection.port,
              )
            }),
          )
        // start() handles EADDRINUSE and returns the actual bound port.
        const started = bus
          .start()
          .then((port) => devServerListens ?? port)
          .then((port) => setDevtoolsConnection({ ...connection, port }))
          .catch((err) =>
            console.error(
              chalk.red(
                '[@tanstack/devtools-rspack] event bus failed to start:',
              ),
              err,
            ),
          )
        busReady = Promise.race([
          started,
          new Promise((resolve) => setTimeout(resolve, BUS_START_TIMEOUT)),
        ])
      }

      const base = prev ? prev(middlewares, server) : middlewares
      base.unshift({
        name: 'tanstack-devtools',
        middleware: (
          req: IncomingMessage & { url?: string },
          res: ServerResponse,
          next: (err?: unknown) => void,
        ) =>
          handleDevToolsRequest(req, res, next, {
            accessPolicy,
            onOpenSource: (parsedData: any) => {
              const { data, routine } = parsedData
              if (routine === 'open-source') {
                return handleOpenSource({
                  data: { type: data.type, data },
                  openInEditor,
                })
              }
              return
            },
            ...(consolePipeEnabled
              ? {
                  onConsolePipe: (entries: Array<any>) => {
                    for (const entry of entries) {
                      const prefix = chalk.cyan('[Client]')
                      const logMethod =
                        originalConsole[entry.level as ConsoleLevel] ??
                        originalConsole.log!
                      const cleanedArgs = stripEnhancedLogPrefix(
                        entry.args,
                        (loc) => chalk.gray(loc),
                      )
                      logMethod(prefix, ...cleanedArgs)
                    }
                  },
                  onConsolePipeSSE: (
                    sseRes: ServerResponse,
                    sseReq: IncomingMessage,
                  ) => {
                    sseRes.setHeader('Content-Type', 'text/event-stream')
                    sseRes.setHeader('Cache-Control', 'no-cache')
                    sseRes.setHeader('Connection', 'keep-alive')
                    ;(sseRes as any).flushHeaders?.()

                    const clientId = ++sseClientId
                    sseClients.push({ res: sseRes, id: clientId })

                    sseReq.on('close', () => {
                      const index = sseClients.findIndex(
                        (c) => c.id === clientId,
                      )
                      if (index !== -1) sseClients.splice(index, 1)
                    })
                  },
                  onServerConsolePipe,
                }
              : {}),
          }),
      })
      // A bus on the dev server answers from its own `request` listener, which runs
      // after this one. Wait for it, so that the other middlewares do not answer the
      // same request.
      if (tlsServer) {
        base.unshift({
          name: 'tanstack-devtools-event-bus',
          middleware: (
            req: IncomingMessage,
            res: ServerResponse,
            next: (err?: unknown) => void,
          ) => {
            if (!req.url?.startsWith('/__devtools/')) {
              next()
              return
            }
            process.nextTick(() => {
              if (!res.headersSent) next()
            })
          },
        })
      }
      return base
    }
  }

  private wirePackageManager(compiler: any, logging: boolean) {
    // Kept between mounts, because looking them up runs the package manager.
    let outdatedDeps: ReturnType<typeof emitOutdatedDeps> | null = null

    // The event target outlives the dev server, so listen only while watching.
    // Stopping a dev server closes the watching but not the compiler, so
    // `shutdown` does not run, and the same compiler can be watched again.
    let removeListeners: (() => void) | null = null
    compiler.hooks.watchClose?.tap(PLUGIN, () => {
      removeListeners?.()
      removeListeners = null
    })

    // Prime outdated deps once the first compilation finishes.
    compiler.hooks.done.tap(PLUGIN, () => {
      outdatedDeps ??= emitOutdatedDeps()
    })

    // Re-read package.json on rebuilds, but ONLY when package.json actually
    // changed (Vite's handleHotUpdate analog gates on
    // `file.endsWith('package.json')`). `emitOutdatedDeps()` spawns a
    // `pnpm/npm outdated` subprocess, so running it on every rebuild would be
    // wasteful. In rspack/webpack the changed paths for a rebuild are on
    // `compiler.modifiedFiles` (a Set of absolute paths).
    compiler.hooks.watchRun?.tapPromise?.(PLUGIN, async () => {
      removeListeners ??= addListeners()
      const modified: Set<string> | undefined = compiler.modifiedFiles
      // `modifiedFiles` is undefined on the first watch run — prime deps once.
      if (!modified) {
        outdatedDeps ??= emitOutdatedDeps()
        return
      }
      // Normalize `\` -> `/` so the basename check is separator-agnostic.
      const packageJsonChanged = [...modified].some((file) => {
        const normalized = file.replace(/\\/g, '/')
        return (
          normalized.endsWith('/package.json') || normalized === 'package.json'
        )
      })
      if (packageJsonChanged) {
        outdatedDeps = emitOutdatedDeps()
        // Push the fresh package.json to connected clients (Vite's
        // handleHotUpdate emits `package-json-read` on a package.json change).
        devtoolsEventClient.emit('package-json-read', {
          packageJson: await readPackageJson(),
        })
      }
    })

    const addListeners = () => {
      // Whenever a client mounts, send it the current package info.
      const offMounted = devtoolsEventClient.on('mounted', async () => {
        // Read it again, as Rspack only watches it if the compilation depends on
        // it. Send it first, because the outdated dependencies can take seconds.
        devtoolsEventClient.emit('package-json-read', {
          packageJson: await readPackageJson(),
        })
        devtoolsEventClient.emit('outdated-deps-read', {
          outdatedDeps: await outdatedDeps,
        })
      })

      const offInstall = devtoolsEventClient.on(
        'install-devtools',
        async (event) => {
          const result = await installPackage(event.payload.packageName)
          devtoolsEventClient.emit('devtools-installed', {
            packageName: event.payload.packageName,
            success: result.success,
            error: result.error,
          })

          if (result.success) {
            const { packageName, pluginName, pluginImport } = event.payload
            if (logging) {
              console.log(
                chalk.blueBright(
                  `[@tanstack/devtools-rspack] Auto-adding ${packageName} to devtools...`,
                ),
              )
            }
            const injectResult = addPluginToDevtools(
              getDevtoolsFileId(),
              packageName,
              pluginName,
              pluginImport,
            )
            if (injectResult.success) {
              devtoolsEventClient.emit('plugin-added', {
                packageName,
                success: true,
              })
              devtoolsEventClient.emit('package-json-read', {
                packageJson: await readPackageJson(),
              })
            }
          }
        },
      )

      const offAddPlugin = devtoolsEventClient.on(
        'add-plugin-to-devtools',
        (event) => {
          const { packageName, pluginName, pluginImport } = event.payload
          if (logging) {
            console.log(
              chalk.blueBright(
                `[@tanstack/devtools-rspack] Adding ${packageName} to devtools...`,
              ),
            )
          }
          const result = addPluginToDevtools(
            getDevtoolsFileId(),
            packageName,
            pluginName,
            pluginImport,
          )
          devtoolsEventClient.emit('plugin-added', {
            packageName,
            success: result.success,
            error: result.error,
          })
        },
      )

      const offBumpVersion = devtoolsEventClient.on(
        'bump-package-version',
        async (event) => {
          const {
            packageName,
            devtoolsPackage,
            pluginName,
            minVersion,
            pluginImport,
          } = event.payload
          if (logging) {
            console.log(
              chalk.blueBright(
                `[@tanstack/devtools-rspack] Bumping ${packageName} to version ${minVersion}...`,
              ),
            )
          }
          const packageWithVersion = minVersion
            ? `${packageName}@^${minVersion}`
            : packageName
          const result = await installPackage(packageWithVersion)

          if (!result.success) {
            devtoolsEventClient.emit('devtools-installed', {
              packageName: devtoolsPackage,
              success: false,
              error: result.error,
            })
            return
          }

          const fileId = getDevtoolsFileId()
          // The bump itself worked, so do not report a failure to add the plugin
          if (!fileId || !pluginImport) {
            devtoolsEventClient.emit('devtools-installed', {
              packageName: devtoolsPackage,
              success: true,
            })
            return
          }

          const injectResult = injectPluginIntoFile(fileId, {
            packageName: devtoolsPackage,
            pluginName,
            pluginImport,
          })
          devtoolsEventClient.emit('plugin-added', {
            packageName: devtoolsPackage,
            success: injectResult.success,
            error: injectResult.error,
          })
          if (injectResult.success) {
            devtoolsEventClient.emit('package-json-read', {
              packageJson: await readPackageJson(),
            })
          }
        },
      )

      return () => {
        offMounted()
        offInstall()
        offAddPlugin()
        offBumpVersion()
      }
    }
  }
}
