import { EventEmitter } from 'node:events'
import { existsSync } from 'node:fs'
import {
  DEFAULT_EDITOR_CONFIG,
  TANSTACK_DEVTOOLS_PACKAGES,
  addPluginToDevtools,
  addSourceToJsx,
  connectConsolePipeServer,
  detectDevtoolsFile,
  emitOutdatedDeps,
  enhanceConsoleLog,
  generateConsolePipeCode,
  generateRuntimeBridgeCode,
  getNamedOrigins,
  handleDevToolsRequest,
  handleOpenSource,
  injectPluginIntoFile,
  injectRuntimeBridge,
  installPackage,
  mergeAllowedHosts,
  normalizePath,
  prependImport,
  readPackageJson,
  removeDevtools,
  stripEnhancedLogPrefix,
  wireRuntimeBridgeChannels,
} from '@tanstack/devtools-bundler-core'
import { devtoolsEventClient } from '@tanstack/devtools-client'
import { ServerEventBus } from '@tanstack/devtools-event-bus/server'
import chalk from 'chalk'
import type { ServerResponse } from 'node:http'
import type {
  ConsoleLevel,
  EditorConfig,
  TanStackDevtoolsConfig,
} from '@tanstack/devtools-bundler-core'
import type { AccessPolicy } from '@tanstack/devtools-event-bus/server'
import type { Environment, Plugin } from 'vite'

export type { ConsoleLevel } from '@tanstack/devtools-bundler-core'

// The virtual module that exports the event bus port, host and protocol.
const CONNECTION_MODULE_ID = 'virtual:tanstack-devtools-connection'
const RESOLVED_CONNECTION_MODULE_ID = `\0${CONNECTION_MODULE_ID}`
const CONNECTION_MODULE_REGEX = /^\0?virtual:tanstack-devtools-connection$/

// The virtual module that runs the console pipe.
const CONSOLE_PIPE_MODULE_ID = 'virtual:tanstack-devtools-console-pipe'
const RESOLVED_CONSOLE_PIPE_MODULE_ID = `\0${CONSOLE_PIPE_MODULE_ID}`
const CONSOLE_PIPE_MODULE_REGEX = /^\0?virtual:tanstack-devtools-console-pipe$/

// The virtual module that runs the runtime bridge.
const RUNTIME_BRIDGE_MODULE_ID = 'virtual:tanstack-devtools-runtime-bridge'
const RESOLVED_RUNTIME_BRIDGE_MODULE_ID = `\0${RUNTIME_BRIDGE_MODULE_ID}`
const RUNTIME_BRIDGE_MODULE_REGEX =
  /^\0?virtual:tanstack-devtools-runtime-bridge$/

// The modules that can be an entry. `html-proxy` is an inline script of an HTML file.
const ENTRY_ID_FILTER = {
  include: /\.(tsx?|jsx?|m[jt]s)$/,
  exclude: /node_modules|\/dist\/|\?(?!html-proxy)/,
}

/**
 * Checks whether a module is a file of the app, not a virtual module or an installed package.
 * @param id - The resolved id of the module.
 * @returns `true` if the file exists outside of `node_modules`.
 */
const isAppFile = (id: string | null) =>
  !!id && !id.includes('/node_modules/') && existsSync(id.split('?')[0]!)

/**
 * Options for {@link devtools}.
 */
export type TanStackDevtoolsViteConfig = TanStackDevtoolsConfig

/**
 * Returns the config unchanged. Use it to get type checking for options that are defined separately
 * from the plugin.
 * @param config - The options to pass to {@link devtools}.
 * @returns The same object.
 * @example
 * ```ts
 * import { defineDevtoolsConfig, devtools } from '@tanstack/devtools-vite'
 *
 * const config = defineDevtoolsConfig({
 *   consolePiping: { levels: ['error', 'warn'] },
 * })
 *
 * export default {
 *   plugins: [devtools(config)],
 * }
 * ```
 */
export const defineDevtoolsConfig = (config: TanStackDevtoolsViteConfig) =>
  config

/**
 * Creates the Vite plugins for TanStack Devtools. In development they start the event bus, inject
 * source locations, enhance console logs and pipe them between the browser and the terminal. In
 * production builds they remove the devtools.
 * @param args - The options. Every feature is enabled if they are left out.
 * @returns The plugins, to be added to `plugins` as they are. Vite flattens the array.
 * @example
 * ```ts
 * import { devtools } from '@tanstack/devtools-vite'
 * import { defineConfig } from 'vite'
 *
 * export default defineConfig({
 *   plugins: [devtools()],
 * })
 * ```
 */
export const devtools = (args?: TanStackDevtoolsViteConfig): Array<Plugin> => {
  let port = 5173
  let protocol: 'http' | 'https' = 'http'
  const logging = args?.logging ?? true
  const enhancedLogsConfig = args?.enhancedLogs ?? { enabled: true }
  const injectSourceConfig = args?.injectSource ?? { enabled: true }
  const removeDevtoolsOnBuild = args?.removeDevtoolsOnBuild ?? true
  const serverBusEnabled = args?.eventBusConfig?.enabled ?? true
  const consolePipingConfig = args?.consolePiping ?? { enabled: true }
  const consolePipingLevels: Array<ConsoleLevel> =
    consolePipingConfig.levels ?? ['log', 'warn', 'error', 'info', 'debug']

  let devtoolsFileId: string | null = null
  let devtoolsPort: number | null = null
  let devtoolsHost: string | null = null
  let devtoolsProtocol: 'http' | 'https' | null = null
  let consolePipeUrl: string | null = null
  // The directories Vite pre-bundles dependencies into start with this path.
  let optimizedDepsDir: string | null = null
  // Disconnects the runtime bridge of a dev server, by its client environment.
  // When Vite restarts with the same plugin instances, the new server is set up
  // before the old one closes, so both are in here for a while.
  const bridgeTeardowns = new Map<Environment, () => void>()
  const teardownBridge = (environment: Environment) => {
    bridgeTeardowns.get(environment)?.()
    bridgeTeardowns.delete(environment)
  }
  // Removes the package management listeners of a dev server, kept the same way.
  const packageListenerCleanups = new Map<Environment, () => void>()
  const cleanupPackageListeners = (environment: Environment) => {
    packageListenerCleanups.get(environment)?.()
    packageListenerCleanups.delete(environment)
  }
  // Disconnects a dev server from the console pipe server, kept the same way.
  const consolePipeDisconnects = new Map<Environment, () => void>()
  const disconnectConsolePipe = (environment: Environment) => {
    consolePipeDisconnects.get(environment)?.()
    consolePipeDisconnects.delete(environment)
  }
  // The entries of the app. Remembered, because a module that an entry imports
  // can import the entry back, which only shows once both are loaded.
  const appEntries = new WeakMap<Environment, Set<string>>()
  // An entry is a module that no other file of the app imports. This is the same
  // for every framework, on the client and on the server.
  const isAppEntry = (environment: Environment, id: string) => {
    if (!ENTRY_ID_FILTER.include.test(id)) return false
    if (ENTRY_ID_FILTER.exclude.test(id)) return false
    if (environment.mode !== 'dev') return false
    const entries = appEntries.get(environment) ?? new Set()
    appEntries.set(environment, entries)
    if (!entries.has(id)) {
      const importers =
        environment.moduleGraph.getModuleById(id)?.importers ?? []
      for (const importer of importers) {
        if (isAppFile(importer.id)) return false
      }
      entries.add(id)
    }
    return true
  }
  // Kept between mounts, because looking them up runs the package manager.
  let outdatedDeps: ReturnType<typeof emitOutdatedDeps> = Promise.resolve(null)

  // Each transform hook has a `filter`, so Vite and Rolldown skip the modules
  // its handler would ignore. The handlers keep their own checks, so Vite
  // before 6.3, which ignores `filter`, behaves as before.
  return [
    {
      enforce: 'pre',
      name: '@tanstack/devtools:inject-source',
      apply(config) {
        return config.mode === 'development' && injectSourceConfig.enabled
      },
      transform: {
        // Run before the transforms of plugins without `order: 'pre'`, also when
        // devtools() is not first in the plugins array. A plugin that changes
        // the code of one environment only would shift the lines and make the
        // SSR and client locations differ, which breaks hydration. An earlier
        // plugin whose transform also has `order: 'pre'` still runs first.
        order: 'pre',
        filter: {
          id: {
            exclude: [
              /node_modules/,
              /\?raw/,
              /\/dist\//,
              /\/build\//,
              // `.ts`, `.mts` and `.cts` files cannot contain JSX.
              /\.[cm]?ts(?:$|\?)/,
            ],
          },
          // Every JSX element starts with `<`.
          code: '<',
        },
        handler(code, id) {
          return addSourceToJsx(code, id, args?.injectSource?.ignore)
        },
      },
    },
    {
      name: '@tanstack/devtools:config',
      enforce: 'pre',
      config(_, { command }) {
        // we do not apply any config changes for build
        if (command !== 'serve') {
          return
        }

        /*  const solidDedupeDeps = [
          'solid-js',
          'solid-js/web',
          'solid-js/store',
          'solid-js/html',
          'solid-js/h',
        ]

        return {
          resolve: {
            dedupe: solidDedupeDeps,
          },
          optimizeDeps: {
            include: solidDedupeDeps,
          },
        } */
      },
    },
    {
      enforce: 'pre',
      name: '@tanstack/devtools:custom-server',
      apply(config) {
        // Custom server is only needed in development for piping events to the client
        return config.mode === 'development'
      },
      async configureServer(server) {
        const serverHost =
          typeof server.config.server.host === 'string'
            ? server.config.server.host
            : 'localhost'
        const { allowedHosts = [], cors } = server.config.server
        const corsOrigin = typeof cors === 'object' ? cors.origin : undefined
        const hosts = [args?.eventBusConfig?.allowedHosts, allowedHosts]
        // For the event bus and the `__tsd` endpoints
        const accessPolicy: AccessPolicy = {
          host: serverHost,
          allowedHosts: mergeAllowedHosts(...hosts),
          // Only origins that are listed. `cors: true` lets every website read
          // modules, which must not let it install packages over the event bus.
          allowedOrigins: [
            ...(args?.eventBusConfig?.allowedOrigins ?? []),
            ...getNamedOrigins(...hosts),
            ...[corsOrigin]
              .flat()
              .filter(
                (origin) =>
                  typeof origin === 'string' || origin instanceof RegExp,
              ),
          ],
        }

        if (serverBusEnabled) {
          const preferredPort = args?.eventBusConfig?.port ?? 4206
          const isHttps = !!server.config.server.https

          // When HTTPS is enabled, piggyback on Vite's server
          // so WebSocket/SSE connections share the same TLS certificate
          const busHttpServer =
            (isHttps && server.httpServer) || args?.eventBusConfig?.httpServer

          // Without a server to attach to, as in middleware mode, the bus starts
          // its own, which only speaks HTTP.
          devtoolsProtocol = isHttps && busHttpServer ? 'https' : 'http'
          devtoolsHost = serverHost

          const bus = new ServerEventBus({
            ...args?.eventBusConfig,
            ...accessPolicy,
            port: preferredPort,
            httpServer: busHttpServer,
          })
          const countUpgradeListeners = () =>
            busHttpServer instanceof EventEmitter
              ? busHttpServer.listenerCount('upgrade')
              : 0
          const upgradeListeners = countUpgradeListeners()
          // start() now handles EADDRINUSE and returns the actual port
          // and rejects on other errors, which must not keep Vite from starting
          devtoolsPort = await bus.start().catch((err) => {
            console.error(
              chalk.red('[@tanstack/devtools-vite] event bus failed to start:'),
              err,
            )
            return preferredPort
          })
          // Vite only listens after this hook, so the bus could not read the port
          // of its server yet. start() does not attach the bus to that server if
          // an earlier bus is still running, so its port is only used if it did.
          if (countUpgradeListeners() > upgradeListeners) {
            busHttpServer?.on('listening', () => {
              const address = busHttpServer.address()
              if (typeof address === 'object' && address) {
                devtoolsPort = address.port
              }
            })
          }
          if ((server as any).environments) {
            const { client } = server.environments
            bridgeTeardowns.set(
              client,
              wireRuntimeBridgeChannels(
                server,
                () => globalThis.__TANSTACK_EVENT_TARGET__,
              ),
            )
            // Vite skips `closeBundle` when the `buildEnd` of any plugin throws.
            server.httpServer?.once('close', () => teardownBridge(client))
          }
        }

        server.middlewares.use((req, _res, next) => {
          if (req.socket.localPort && req.socket.localPort !== port) {
            port = req.socket.localPort
          }
          // In middleware mode the server is not Vite's own, so `server.https`
          // does not tell whether it uses TLS.
          if (req.socket.localPort) {
            protocol = (req.socket as { encrypted?: boolean }).encrypted
              ? 'https'
              : 'http'
          }
          next()
        })
        protocol = server.config.server.https ? 'https' : 'http'
        // An event bus attached to Vite's server answers its requests from its own
        // `request` listener, which runs after this one. Wait for it, so that the
        // rest of Vite's middlewares do not answer the same request.
        server.middlewares.use((req, res, next) => {
          if (!req.url?.startsWith('/__devtools/')) {
            next()
            return
          }
          process.nextTick(() => {
            if (!res.headersSent) {
              next()
            }
          })
        })
        if (server.config.server.port) {
          port = server.config.server.port
        }

        server.httpServer?.on('listening', () => {
          port = server.config.server.port
        })

        const editor = args?.editor ?? DEFAULT_EDITOR_CONFIG
        const openInEditor: EditorConfig['open'] = async (
          path,
          lineNum,
          columnNum,
        ) => {
          if (!path) {
            return
          }
          await editor.open(path, lineNum, columnNum)
        }

        const originalConsole = Object.fromEntries(
          consolePipingLevels.map((l) => [l, console[l].bind(console)]),
        ) as Partial<Record<ConsoleLevel, typeof console.log>>

        // SSE clients for broadcasting server logs to browser
        const sseClients: Array<{
          res: ServerResponse
          id: number
        }> = []
        let sseClientId = 0
        const consolePipingEnabled = consolePipingConfig.enabled ?? true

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
          } catch {}
        }

        // The app's server runtime may not trust the certificate of the dev
        // server, so with HTTPS it posts its logs to a local HTTP server.
        consolePipeUrl = null
        if (consolePipingEnabled && server.config.server.https) {
          const connection = await connectConsolePipeServer(onServerConsolePipe)
          if (connection) {
            consolePipeUrl = connection.url
            if ((server as any).environments) {
              const { client } = server.environments
              consolePipeDisconnects.set(client, connection.disconnect)
              // Vite skips `closeBundle` when the `buildEnd` of any plugin throws.
              server.httpServer?.once('close', () =>
                disconnectConsolePipe(client),
              )
            }
          }
        }

        server.middlewares.use((req, res, next) =>
          handleDevToolsRequest(req, res, next, {
            accessPolicy,
            onOpenSource: (parsedData) => {
              const { data, routine } = parsedData
              if (routine === 'open-source') {
                return handleOpenSource({
                  data: { type: data.type, data },
                  openInEditor,
                })
              }
              return
            },
            ...(consolePipingEnabled
              ? {
                  onConsolePipe: (entries) => {
                    for (const entry of entries) {
                      const prefix = chalk.cyan('[Client]')
                      const logMethod =
                        originalConsole[entry.level as ConsoleLevel] ??
                        // log exists in consolePipingLevels
                        originalConsole.log!

                      const cleanedArgs = stripEnhancedLogPrefix(
                        entry.args,
                        (loc) => chalk.gray(loc),
                      )
                      logMethod(prefix, ...cleanedArgs)
                    }
                  },
                  onConsolePipeSSE: (sseRes, sseReq) => {
                    sseRes.setHeader('Content-Type', 'text/event-stream')
                    sseRes.setHeader('Cache-Control', 'no-cache')
                    sseRes.setHeader('Connection', 'keep-alive')
                    sseRes.flushHeaders()

                    const clientId = ++sseClientId
                    sseClients.push({ res: sseRes, id: clientId })

                    sseReq.on('close', () => {
                      const index = sseClients.findIndex(
                        (c) => c.id === clientId,
                      )
                      if (index !== -1) {
                        sseClients.splice(index, 1)
                      }
                    })
                  },
                  onServerConsolePipe,
                }
              : {}),
          }),
        )
      },
      // Vite calls this for each environment of a dev server that closes, also in
      // middleware mode, where there is no `httpServer` to listen to.
      closeBundle() {
        teardownBridge(this.environment)
        disconnectConsolePipe(this.environment)
      },
    },
    {
      name: '@tanstack/devtools:remove-devtools-on-build',
      apply(config, { command }) {
        // Builds that a dev server starts, such as a service worker, must match
        // the pages it serves. It sets NODE_ENV to 'development'. The mode can't
        // tell, as `vite build --mode development` is a production build.
        const isProductionBuild =
          command !== 'serve' && process.env.NODE_ENV !== 'development'
        // Check both command and mode to support various hosting providers
        // Some providers (Cloudflare, Netlify, Heroku) might not use 'build' command
        // but will always set mode to 'production' for production builds
        return (
          (isProductionBuild || config.mode === 'production') &&
          removeDevtoolsOnBuild
        )
      },
      enforce: 'pre',
      transform: {
        filter: {
          id: { exclude: [/node_modules/, /\?raw/] },
          code: [...TANSTACK_DEVTOOLS_PACKAGES],
        },
        handler(code, id) {
          if (
            id.includes('node_modules') ||
            id.includes('?raw') ||
            !TANSTACK_DEVTOOLS_PACKAGES.some((pkg) => code.includes(pkg))
          )
            return
          const transform = removeDevtools(code, id)
          if (!transform) return
          if (logging) {
            console.log(
              `\n${chalk.greenBright(`[@tanstack/devtools-vite]`)} Removed devtools code from: ${id.replace(normalizePath(process.cwd()), '')}\n`,
            )
          }
          return transform
        },
      },
    },
    {
      name: '@tanstack/devtools:event-client-setup',
      apply(config, { command }) {
        if (
          process.env.CI ||
          process.env.NODE_ENV !== 'development' ||
          command !== 'serve'
        )
          return false
        return config.mode === 'development'
      },
      configureServer(server) {
        outdatedDeps = emitOutdatedDeps()

        // Listen for package installation requests
        const offInstall = devtoolsEventClient.on(
          'install-devtools',
          async (event) => {
            const result = await installPackage(event.payload.packageName)
            devtoolsEventClient.emit('devtools-installed', {
              packageName: event.payload.packageName,
              success: result.success,
              error: result.error,
            })

            // If installation was successful, automatically add the plugin to devtools
            if (result.success) {
              const { packageName, pluginName, pluginImport } = event.payload

              console.log(
                chalk.blueBright(
                  `[@tanstack/devtools-vite] Auto-adding ${packageName} to devtools...`,
                ),
              )

              const injectResult = addPluginToDevtools(
                devtoolsFileId,
                packageName,
                pluginName,
                pluginImport,
              )

              if (injectResult.success) {
                // Emit plugin-added event so the UI updates
                devtoolsEventClient.emit('plugin-added', {
                  packageName,
                  success: true,
                })

                // Also re-read package.json to update the UI with the newly installed package
                const updatedPackageJson = await readPackageJson()
                devtoolsEventClient.emit('package-json-read', {
                  packageJson: updatedPackageJson,
                })
              }
            }
          },
        )

        // Listen for add plugin to devtools requests
        const offAddPlugin = devtoolsEventClient.on(
          'add-plugin-to-devtools',
          (event) => {
            const { packageName, pluginName, pluginImport } = event.payload

            console.log(
              chalk.blueBright(
                `[@tanstack/devtools-vite] Adding ${packageName} to devtools...`,
              ),
            )

            const result = addPluginToDevtools(
              devtoolsFileId,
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

        // Handle bump-package-version event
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

            console.log(
              chalk.blueBright(
                `[@tanstack/devtools-vite] Bumping ${packageName} to version ${minVersion}...`,
              ),
            )

            // Install the package with the minimum version
            const packageWithVersion = minVersion
              ? `${packageName}@^${minVersion}`
              : packageName

            const result = await installPackage(packageWithVersion)

            if (!result.success) {
              console.log(
                chalk.redBright(
                  `[@tanstack/devtools-vite] Failed to bump ${packageName}: ${result.error}`,
                ),
              )
              devtoolsEventClient.emit('devtools-installed', {
                packageName: devtoolsPackage,
                success: false,
                error: result.error,
              })
              return
            }

            console.log(
              chalk.greenBright(
                `[@tanstack/devtools-vite] Successfully bumped ${packageName} to ${minVersion}!`,
              ),
            )

            // The bump itself worked, so do not report a failure to add the plugin
            if (!pluginImport) {
              devtoolsEventClient.emit('devtools-installed', {
                packageName: devtoolsPackage,
                success: true,
              })
              return
            }

            // Check if we found the devtools file
            if (!devtoolsFileId) {
              console.log(
                chalk.yellowBright(
                  `[@tanstack/devtools-vite] Devtools file not found. Skipping auto-injection.`,
                ),
              )
              devtoolsEventClient.emit('devtools-installed', {
                packageName: devtoolsPackage,
                success: true,
              })
              return
            }

            // Now inject the devtools plugin
            console.log(
              chalk.blueBright(
                `[@tanstack/devtools-vite] Adding ${devtoolsPackage} to devtools...`,
              ),
            )

            const injectResult = injectPluginIntoFile(devtoolsFileId, {
              packageName: devtoolsPackage,
              pluginName,
              pluginImport,
            })

            if (injectResult.success) {
              console.log(
                chalk.greenBright(
                  `[@tanstack/devtools-vite] Successfully added ${devtoolsPackage} to devtools!`,
                ),
              )

              devtoolsEventClient.emit('plugin-added', {
                packageName: devtoolsPackage,
                success: true,
              })

              // Re-read package.json to update the UI
              const updatedPackageJson = await readPackageJson()
              devtoolsEventClient.emit('package-json-read', {
                packageJson: updatedPackageJson,
              })
            } else {
              console.log(
                chalk.redBright(
                  `[@tanstack/devtools-vite] Failed to add ${devtoolsPackage} to devtools: ${injectResult.error}`,
                ),
              )

              devtoolsEventClient.emit('plugin-added', {
                packageName: devtoolsPackage,
                success: false,
                error: injectResult.error,
              })
            }
          },
        )

        // whenever a client mounts we send all the current info to the subscribers
        const offMounted = devtoolsEventClient.on('mounted', async () => {
          // Read it again, as it may have changed since the server started. Send
          // it first, because the outdated dependencies can take seconds.
          devtoolsEventClient.emit('package-json-read', {
            packageJson: await readPackageJson(),
          })
          devtoolsEventClient.emit('outdated-deps-read', {
            outdatedDeps: await outdatedDeps,
          })
        })

        const { client } = server.environments
        packageListenerCleanups.set(client, () => {
          offInstall()
          offAddPlugin()
          offBumpVersion()
          offMounted()
        })
        // Vite skips `closeBundle` when the `buildEnd` of any plugin throws.
        server.httpServer?.once('close', () => cleanupPackageListeners(client))

        // Console piping is now handled via HTTP endpoints in the custom-server plugin
      },
      // Vite calls this for each environment of a dev server that closes, also in
      // middleware mode, where there is no `httpServer` to listen to.
      closeBundle() {
        cleanupPackageListeners(this.environment)
      },
      async handleHotUpdate({ file }) {
        if (file.endsWith('package.json')) {
          const newPackageJson = await readPackageJson()
          devtoolsEventClient.emit('package-json-read', {
            packageJson: newPackageJson,
          })
          outdatedDeps = emitOutdatedDeps()
        }
      },
    },
    // Enhanced logs must run BEFORE console-pipe-transform: the latter adds an
    // import to the entries, which would shift the column that the "Go to
    // Source" links of a log on the same line point to.
    {
      name: '@tanstack/devtools:better-console-logs',
      enforce: 'pre',
      apply(config) {
        return config.mode === 'development' && enhancedLogsConfig.enabled
      },
      transform: {
        filter: {
          id: {
            exclude: [/node_modules/, /\?raw/, /\/dist\//, /\/build\//],
          },
          code: {
            include: 'console.',
          },
        },
        handler(code, id) {
          return enhanceConsoleLog(code, id, port, protocol)
        },
      },
    },
    // Import the console pipe in the entries of the app (both client and server)
    {
      name: '@tanstack/devtools:console-pipe-transform',
      enforce: 'pre',
      apply(config, { command }) {
        return (
          config.mode === 'development' &&
          command === 'serve' &&
          (consolePipingConfig.enabled ?? true)
        )
      },
      resolveId: {
        filter: { id: CONSOLE_PIPE_MODULE_REGEX },
        handler(id) {
          if (id !== CONSOLE_PIPE_MODULE_ID) return
          return RESOLVED_CONSOLE_PIPE_MODULE_ID
        },
      },
      load: {
        filter: { id: CONSOLE_PIPE_MODULE_REGEX },
        handler(id) {
          if (id !== RESOLVED_CONSOLE_PIPE_MODULE_ID) return
          return generateConsolePipeCode(
            consolePipingLevels,
            consolePipeUrl ?? `http://localhost:${port}`,
          )
        },
      },
      transform: {
        filter: { id: ENTRY_ID_FILTER },
        handler(code, id) {
          if (!isAppEntry(this.environment, id)) return
          // Before the other imports, so logs of those modules are piped too, and
          // without a new line, so the lines of the module stay in place.
          return prependImport(code, id, CONSOLE_PIPE_MODULE_ID)
        },
      },
    },
    {
      name: '@tanstack/devtools:inject-plugin',
      apply(config, { command }) {
        return config.mode === 'development' && command === 'serve'
      },
      transform: {
        filter: {
          // The user's devtools setup is never an installed package.
          id: { exclude: [/node_modules/] },
          code: [...TANSTACK_DEVTOOLS_PACKAGES],
        },
        handler(code, id) {
          if (id.includes('node_modules')) return
          // First pass: find where TanStackDevtools is imported
          if (!devtoolsFileId && detectDevtoolsFile(code)) {
            // Extract actual file path (remove query params)
            const [filePath] = id.split('?')
            if (filePath) {
              devtoolsFileId = filePath
            }
          }

          return undefined
        },
      },
    },
    {
      name: '@tanstack/devtools:connection-injection',
      apply(config, { command }) {
        return config.mode === 'development' && command === 'serve'
      },
      configResolved(config) {
        optimizedDepsDir = `${config.cacheDir}/deps`
      },
      resolveId: {
        filter: { id: CONNECTION_MODULE_REGEX },
        handler(id) {
          if (id === CONNECTION_MODULE_ID) return RESOLVED_CONNECTION_MODULE_ID
          return undefined
        },
      },
      // Vite serves this module with `no-cache`, as its URL has no `?v=`.
      load: {
        filter: { id: CONNECTION_MODULE_REGEX },
        handler(id) {
          if (id !== RESOLVED_CONNECTION_MODULE_ID) return
          return [
            `export const __TANSTACK_DEVTOOLS_PORT__ = ${devtoolsPort ?? 4206}`,
            `export const __TANSTACK_DEVTOOLS_HOST__ = ${JSON.stringify(devtoolsHost ?? 'localhost')}`,
            `export const __TANSTACK_DEVTOOLS_PROTOCOL__ = ${JSON.stringify(devtoolsProtocol ?? 'http')}`,
          ].join('\n')
        },
      },
      transform: {
        filter: {
          // A filter cannot depend on the resolved `cacheDir`, so this accepts
          // any `/deps` directory and the handler checks for the exact one.
          id: /@tanstack\/(?:devtools|event-bus)|\/packages\/event-bus\/|\/deps/,
          code: /__TANSTACK_DEVTOOLS_(?:PORT|HOST|PROTOCOL)__/,
        },
        handler(code, id) {
          const hasPlaceholder =
            code.includes('__TANSTACK_DEVTOOLS_PORT__') ||
            code.includes('__TANSTACK_DEVTOOLS_HOST__') ||
            code.includes('__TANSTACK_DEVTOOLS_PROTOCOL__')
          if (!hasPlaceholder) return
          if (
            !id.includes('@tanstack/devtools') &&
            !id.includes('@tanstack/event-bus') &&
            // Vite resolves workspace links to the real path in this repository.
            !id.includes('/packages/event-bus/') &&
            // Pre-bundled Vite chunks no longer include the package name.
            !(optimizedDepsDir && id.startsWith(optimizedDepsDir))
          )
            return
          // Another devtools() in the same config already added the import, and
          // importing the same names twice is a syntax error.
          if (code.includes(CONNECTION_MODULE_ID)) return

          // Import the placeholders instead of replacing them with the values.
          // Browsers cache `?v=` modules as immutable, so a port written into
          // this code would outlive a dev server restart that changes it.
          // Appended, so the lines of the module stay in place.
          return `${code}\nimport { __TANSTACK_DEVTOOLS_PORT__, __TANSTACK_DEVTOOLS_HOST__, __TANSTACK_DEVTOOLS_PROTOCOL__ } from '${CONNECTION_MODULE_ID}'`
        },
      },
    },
    {
      name: '@tanstack/devtools:runtime-bridge',
      apply(config, { command }) {
        return config.mode === 'development' && command === 'serve'
      },
      transform: {
        // The modules `injectRuntimeBridge` accepts, outside a query.
        filter: {
          id: {
            include: /devtools-event-client|event-bus-client/,
            exclude: /\?/,
          },
          code: 'EventClient',
        },
        handler(code, id) {
          if (id.includes('?')) return
          return injectRuntimeBridge(
            code,
            id,
            (this as any).environment?.name as string | undefined,
          )
        },
      },
    },
    // The transform above misses an event client that Vite externalizes, which
    // is the default for an installed package on the server. Import the bridge in
    // the server entries too: the global target it sets reaches every client.
    {
      name: '@tanstack/devtools:runtime-bridge-entries',
      enforce: 'pre',
      apply(config, { command }) {
        return config.mode === 'development' && command === 'serve'
      },
      resolveId: {
        filter: { id: RUNTIME_BRIDGE_MODULE_REGEX },
        handler(id) {
          if (id !== RUNTIME_BRIDGE_MODULE_ID) return
          return RESOLVED_RUNTIME_BRIDGE_MODULE_ID
        },
      },
      load: {
        filter: { id: RUNTIME_BRIDGE_MODULE_REGEX },
        handler(id) {
          if (id !== RESOLVED_RUNTIME_BRIDGE_MODULE_ID) return
          return generateRuntimeBridgeCode()
        },
      },
      transform: {
        filter: { id: ENTRY_ID_FILTER },
        handler(code, id) {
          if (this.environment.name === 'client') return
          if (!isAppEntry(this.environment, id)) return
          // Before the other imports, so the target is set when they run.
          return prependImport(code, id, RUNTIME_BRIDGE_MODULE_ID)
        },
      },
    },
  ]
}
