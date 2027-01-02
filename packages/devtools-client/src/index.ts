import { EventClient } from '@tanstack/devtools-event-client'

/**
 * The `package.json` in the directory the dev server runs in, as the bundler plugins send it to the
 * marketplace. It is parsed without validation, so the fields may not match these types.
 */
export interface PackageJson {
  /**
   * The package name, including its scope. Applications often have none.
   */
  name?: string
  /**
   * The package version. Not the version of any dependency.
   */
  version?: string
  /**
   * A short summary, as shown on npm.
   */
  description?: string
  /**
   * Whoever wrote the package. npm also allows an object here, which this type does not cover.
   */
  author?: string
  /**
   * An SPDX license identifier, such as `MIT`.
   */
  license?: string
  /**
   * The commands run with `npm run`, by script name.
   */
  scripts?: Record<string, string>
  /**
   * Terms that npm search matches.
   */
  keywords?: Array<string>
  /**
   * The URL of the project website.
   */
  homepage?: string
  /**
   * Where the source code lives: a shorthand such as `github:owner/name`, or a URL with its version
   * control system.
   */
  repository?:
    | string
    | {
        type: string
        url: string
      }
  /**
   * Where to report issues: a URL, or an object that can also have an email address.
   */
  bugs?:
    | string
    | {
        url?: string
        email?: string
      }
  /**
   * The text of the README. The registry adds it to package metadata, and it is rarely set in the
   * file.
   */
  readme?: string
  /**
   * The package manager and version that Corepack uses, such as `pnpm@10.0.0`.
   */
  packageManager?: string
  /**
   * The supported version ranges of runtimes and package managers, such as `node`.
   */
  engines?: Record<string, string>
  /**
   * Whether npm refuses to publish the package.
   */
  private?: boolean
  /**
   * How Node.js loads the `.js` files of the package. CommonJS if omitted.
   */
  type?: 'module' | 'commonjs'
  /**
   * The versions npm uses in place of the ones that dependencies ask for.
   */
  overrides?: Record<string, string>
  /**
   * The version ranges of the packages needed at runtime, by package name.
   */
  dependencies?: Record<string, string>
  /**
   * The version ranges of the packages only needed for development, by package name. The
   * marketplace installs plugins here.
   */
  devDependencies?: Record<string, string>
  /**
   * The version ranges of the packages that the consumer has to provide, by package name.
   */
  peerDependencies?: Record<string, string>
  [key: string]: any
}

/**
 * The dependencies that have a newer version, by package name, as printed by the `outdated` command
 * of the package manager. The fields are the ones npm prints, and other package managers may leave
 * some out.
 */
export interface OutdatedDeps {
  [key: string]: {
    current: string
    wanted: string
    latest: string
    dependent: string
    location: string
  }
}

/**
 * A plugin that the marketplace asks the bundler plugin to install, or to add to the source file
 * that renders `TanStackDevtools`.
 */
export interface PluginInjection {
  /**
   * The npm package to install, and to import the plugin from. In `bump-package-version`, the
   * package to update instead.
   */
  packageName: string
  /**
   * The `name` given to the plugin in the source file. Not used when `pluginImport.type` is
   * `function`.
   */
  pluginName: string
  /**
   * How to use the plugin in the source file. If omitted, the package can be installed, but adding
   * the plugin fails.
   */
  pluginImport?: {
    /**
     * The named export to import from the package. It must be a valid identifier.
     */
    importName: string
    /**
     * The subpath of the package to import from, without a leading `./`, such as `react` for
     * `@tanstack/devtools-a11y/react`. If omitted, the plugin is imported from the package itself.
     */
    subpath?: string
    /**
     * With `jsx`, the export is rendered as a component in the `render` of a new plugin. With
     * `function`, it is called without arguments and returns the plugin.
     */
    type: 'jsx' | 'function'
  }
}

interface EventMap {
  ready: {
    packageJson: PackageJson | null
    outdatedDeps: OutdatedDeps | null
  }
  'outdated-deps-read': {
    outdatedDeps: OutdatedDeps | null
  }
  'package-json-read': {
    packageJson: PackageJson | null
  }
  mounted: void
  'install-devtools': PluginInjection
  'devtools-installed': {
    packageName: string
    success: boolean
    error?: string
  }
  'add-plugin-to-devtools': PluginInjection
  'plugin-added': {
    packageName: string
    success: boolean
    error?: string
  }
  'bump-package-version': PluginInjection & {
    devtoolsPackage: string
    minVersion?: string
  }
  'package-json-updated': {
    packageJson: PackageJson | null
  }
  'trigger-toggled': {
    isOpen: boolean
  }
}

/**
 * The `DevtoolsEventClient` carries the events between the devtools and the bundler plugins, such
 * as the requests of the marketplace and their results. Use the shared `devtoolsEventClient`
 * instead of creating one.
 * @example
 * ```ts
 * import { devtoolsEventClient } from '@tanstack/devtools-client'
 *
 * devtoolsEventClient.emit('trigger-toggled', { isOpen: true })
 * ```
 */
export class DevtoolsEventClient extends EventClient<EventMap> {
  constructor() {
    super({
      pluginId: 'tanstack-devtools-core',
    })
  }
}

/**
 * The shared {@link DevtoolsEventClient}, used by the devtools and the bundler plugins.
 */
const devtoolsEventClient = new DevtoolsEventClient()

export { devtoolsEventClient }
