import { exec, execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { devtoolsEventClient } from '@tanstack/devtools-client'
import chalk from 'chalk'
import { injectPluginIntoFile } from './inject-plugin'
import { readPackageJson, tryParseJson } from './utils'
import type { OutdatedDeps, PluginInjection } from '@tanstack/devtools-client'

/**
 * Returns the command that lists outdated dependencies as JSON.
 * @param packageManager - The detected package manager. Unknown ones are treated as npm.
 * @returns The full command line.
 */
const getOutdatedCommand = (packageManager: string): string => {
  switch (packageManager) {
    case 'yarn':
      return 'yarn outdated --json'
    case 'pnpm':
      return 'pnpm outdated --format json'
    case 'bun':
      return 'bun outdated --json'
    case 'npm':
    default:
      return 'npm outdated --json'
  }
}

/**
 * Adds a plugin to the file that sets up the devtools, and logs the result to the terminal.
 * @param devtoolsFileId - The path of that file, or `null` if it is not known, which is an error.
 * @param packageName - The package to import the plugin from.
 * @param pluginName - The `name` shown for the plugin in the devtools.
 * @param pluginImport - What to import and whether it is a component or a function. Without it
 * nothing is added.
 * @returns Whether the file was written, with the reason in `error` if it was not.
 */
export const addPluginToDevtools = (
  devtoolsFileId: string | null,
  packageName: string,
  pluginName: string,
  pluginImport?: PluginInjection['pluginImport'],
): { success: boolean; error?: string } => {
  // Check if we found the devtools file
  if (!devtoolsFileId) {
    const error = 'Devtools file not found'
    console.log(
      chalk.yellowBright(
        `[@tanstack/devtools-vite] Could not add plugin. ${error}.`,
      ),
    )
    return { success: false, error }
  }

  // Inject the plugin into the file
  const result = injectPluginIntoFile(devtoolsFileId, {
    packageName,
    pluginName,
    pluginImport,
  })

  if (result.success) {
    console.log(
      chalk.greenBright(
        `[@tanstack/devtools-vite] Successfully added ${packageName} to devtools!`,
      ),
    )
  } else {
    console.log(
      chalk.yellowBright(
        `[@tanstack/devtools-vite] Could not add plugin: ${result.error}`,
      ),
    )
  }

  return result
}
/**
 * Returns the command that installs a package as a dev dependency.
 * @param packageManager - The detected package manager. Unknown ones are treated as npm.
 * @param packageName - The package to install, with an optional version.
 * @returns The command and its arguments.
 */
const getInstallCommand = (
  packageManager: string,
  packageName: string,
): [string, Array<string>] => {
  switch (packageManager) {
    case 'yarn':
      return ['yarn', ['add', '-D', packageName]]
    case 'pnpm':
      return ['pnpm', ['add', '-D', packageName]]
    case 'bun':
      return ['bun', ['add', '-D', packageName]]
    case 'npm':
    default:
      return ['npm', ['install', '-D', packageName]]
  }
}

/**
 * An npm package name with an optional version, like `@scope/name@^1.2.3`.
 * The name comes from an unauthenticated event bus message, so the pattern
 * allows no shell syntax and no leading `-` (a CLI flag).
 */
const PACKAGE_SPEC = /^(@[a-z0-9][\w.~-]*\/)?[a-z0-9][\w.~-]*(@[\w.^~+-]+)?$/i

/**
 * Installs a package as a dev dependency in the working directory, with the package manager found
 * by its lock file. Emits `package-json-updated` after a successful install.
 * @param packageName - The package to install, with an optional version like `name@^1.2.3`.
 * Anything else is rejected without running a command.
 * @returns Whether it was installed, with the reason in `error` if it was not. The promise never
 * rejects because of a failed install.
 */
export const installPackage = async (
  packageName: string,
): Promise<{
  success: boolean
  error?: string
}> => {
  if (!PACKAGE_SPEC.test(packageName)) {
    const error = `Invalid package name: ${JSON.stringify(packageName)}`
    console.error(chalk.redBright(`[@tanstack/devtools-vite] ${error}`))
    return { success: false, error }
  }

  return new Promise((resolve) => {
    const packageManager = detectPackageManager()
    const [command, args] = getInstallCommand(packageManager, packageName)

    console.log(
      chalk.blueBright(
        `[@tanstack/devtools-vite] Installing ${packageName}...`,
      ),
    )

    const onDone = async (installError: Error | null) => {
      if (installError) {
        console.error(
          chalk.redBright(
            `[@tanstack/devtools-vite] Failed to install ${packageName}:`,
          ),
          installError.message,
        )
        resolve({
          success: false,
          error: installError.message,
        })
        return
      }

      console.log(
        chalk.greenBright(
          `[@tanstack/devtools-vite] Successfully installed ${packageName}`,
        ),
      )

      // Read the updated package.json and emit the event
      const updatedPackageJson = await readPackageJson()
      devtoolsEventClient.emit('package-json-updated', {
        packageJson: updatedPackageJson,
      })

      resolve({ success: true })
    }

    // Package managers are `.cmd` shims on Windows, which start only through
    // a shell. PACKAGE_SPEC keeps shell syntax out of the command there.
    if (process.platform === 'win32') {
      exec([command, ...args].join(' '), onDone)
    } else {
      execFile(command, args, onDone)
    }
  })
}

/**
 * Detects the package manager used in the project by checking for lock files in the working
 * directory.
 * @returns The first match in the order bun, pnpm, yarn, npm, or `'pnpm'` if there is no lock file.
 */
const detectPackageManager = (): 'npm' | 'yarn' | 'pnpm' | 'bun' => {
  const cwd = process.cwd()

  // Check for lock files in order of specificity
  if (existsSync(join(cwd, 'bun.lockb')) || existsSync(join(cwd, 'bun.lock'))) {
    return 'bun'
  }
  if (existsSync(join(cwd, 'pnpm-lock.yaml'))) {
    return 'pnpm'
  }
  if (existsSync(join(cwd, 'yarn.lock'))) {
    return 'yarn'
  }
  if (existsSync(join(cwd, 'package-lock.json'))) {
    return 'npm'
  }

  // Default to pnpm if no lock file is found
  return 'pnpm'
}

/**
 * Checks whether the parsed output lists dependencies. npm and Yarn 1 also print errors and
 * messages as JSON.
 * @param output - The parsed output of the `outdated` command.
 * @returns `true` if every entry has a `wanted` version, also if there are no entries. npm prints an
 * array for a package that is outdated in several places.
 */
const isOutdatedDeps = (output: OutdatedDeps): boolean =>
  Object.values<{ wanted?: string } | null>(output)
    .flat()
    .every((dep) => typeof dep?.wanted === 'string')

/**
 * Looks up outdated dependencies with the package manager and emits them as `outdated-deps-read`.
 * @returns The outdated dependencies, or `null` without emitting if the command prints anything
 * else, like nothing, an error or something that is not valid JSON.
 */
export const emitOutdatedDeps = async () => {
  return await new Promise<OutdatedDeps | null>((resolve) => {
    const packageManager = detectPackageManager()
    const outdatedCommand = getOutdatedCommand(packageManager)

    exec(outdatedCommand, (_, stdout) => {
      // outdated commands exit with code 1 if there are outdated packages, but still output valid JSON
      const output = tryParseJson<OutdatedDeps>(stdout)
      // Always settle, because the bundler plugins await this before they send `package-json-read`
      if (!output || !isOutdatedDeps(output)) {
        resolve(null)
        return
      }
      devtoolsEventClient.emit('outdated-deps-read', { outdatedDeps: output })
      resolve(output)
    })
  })
}
