import { execSync, spawn } from 'node:child_process'
import { basename } from 'node:path'

type OpenSourceData = {
  type: 'open-source'
  data: {
    /**
     * The source file to open.
     */
    source?: string
    /**
     * The React Router route ID, usually discovered via the `useMatches` hook.
     */
    routeID?: string
    /**
     * The line number in the source file.
     */
    line?: number
    /**
     * The column number in the source file.
     */
    column?: number
  }
}

/**
 * How source files are opened when "Go to Source" or the source inspector is used.
 */
export type EditorConfig = {
  /**
   * The name of the editor. It is only a label and does not affect how files are opened.
   */
  name: string
  /**
   * Opens a file in the editor. The line and column are 1-based numbers passed as strings, and
   * `undefined` if unknown.
   */
  open: (
    path: string,
    lineNumber: string | undefined,
    columnNumber?: string,
  ) => Promise<void>
}

const SHELL_METACHARACTERS = /[\s()$[\]{}*?'"`\\!#&;|<>~]/

/**
 * Whether a path contains characters a shell would re-interpret, like the
 * parentheses in route-group folders (`(dashboard)`) or `$` in param folders.
 * @param path - The file path to check.
 * @returns Whether the path needs shell quoting.
 */
export const hasShellMetacharacters = (path: string): boolean =>
  SHELL_METACHARACTERS.test(path)

/**
 * Single-quotes a shell argument so an `eval`-based editor wrapper (Cursor's
 * CLI) passes it through untouched instead of failing on `(` or expanding `$`.
 * @param arg - The argument to quote.
 * @returns The single-quoted argument.
 */
export const quoteShellArgument = (arg: string): string =>
  `'${arg.replace(/'/g, `'\\''`)}'`

/**
 * The arguments that open a file in Cursor at a line and column, with the
 * target quoted for its shell wrapper.
 * @param path - The source file to open.
 * @param lineNumber - The 1-based line, if known.
 * @param columnNumber - The 1-based column, if known.
 * @returns The Cursor CLI arguments.
 */
export const buildCursorOpenArgs = (
  path: string,
  lineNumber: string | undefined,
  columnNumber: string | undefined,
): Array<string> => [
  '-r',
  '-g',
  quoteShellArgument(
    `${path}${lineNumber ? `:${lineNumber}` : ''}${columnNumber ? `:${columnNumber}` : ''}`,
  ),
]

const isCursorCommand = (command: string | undefined): command is string =>
  command !== undefined &&
  basename(command.trim().split(/\s+/)[0]!) === 'cursor'

/**
 * The Cursor CLI command if Cursor is the editor `launch-editor` would pick:
 * `LAUNCH_EDITOR` first, then a running Cursor process, then
 * `VISUAL`/`EDITOR`. `undefined` for any other editor.
 * @param env - The environment to read editor variables from.
 * @param platform - The operating system platform.
 * @param processList - The running process names, one per line.
 * @returns The Cursor command, or `undefined` for any other editor.
 */
export const resolveCursorCommand = (
  env: Record<string, string | undefined>,
  platform: string,
  processList: string,
): string | undefined => {
  if (env.LAUNCH_EDITOR) {
    return isCursorCommand(env.LAUNCH_EDITOR) ? env.LAUNCH_EDITOR : undefined
  }
  if (
    platform === 'darwin' &&
    processList.includes('Cursor.app/Contents/MacOS/Cursor')
  ) {
    return 'cursor'
  }
  if (
    platform === 'linux' &&
    processList.split('\n').some((proc) => basename(proc.trim()) === 'cursor')
  ) {
    return 'cursor'
  }
  const envEditor = env.VISUAL || env.EDITOR
  return isCursorCommand(envEditor) ? envEditor : undefined
}

const runningProcesses = (): string => {
  try {
    return execSync(
      process.platform === 'linux'
        ? 'ps x --no-heading -o comm --sort=comm'
        : 'ps x -o comm=',
      { stdio: ['pipe', 'pipe', 'ignore'] },
    ).toString()
  } catch {
    return ''
  }
}

/**
 * The editor used when none is configured. It opens files with `launch-editor`,
 * except Cursor with a shell-special path: Cursor's CLI wrapper `eval`s
 * its arguments, so an unquoted `(dashboard)` path is a shell syntax error
 * there. That one case spawns Cursor directly with the target quoted, which
 * `launch-editor` cannot do (it refuses paths that do not exist verbatim).
 */
export const DEFAULT_EDITOR_CONFIG: EditorConfig = {
  name: 'VSCode',
  open: async (path, lineNumber, columnNumber) => {
    if (process.platform !== 'win32' && hasShellMetacharacters(path)) {
      const cursor = resolveCursorCommand(
        process.env,
        process.platform,
        process.env.LAUNCH_EDITOR ? '' : runningProcesses(),
      )
      if (cursor) {
        const child = spawn(
          cursor,
          buildCursorOpenArgs(path, lineNumber, columnNumber),
          { stdio: 'inherit' },
        )
        child.on('error', (err) => {
          console.warn(`Failed to open ${path} in editor: ${err.message}`)
        })
        child.on('exit', (code) => {
          if (code) {
            console.warn(`Failed to open ${path} in editor: (code ${code})`)
          }
        })
        return
      }
    }
    const launch = (await import('launch-editor')).default
    launch(
      `${path}${lineNumber ? `:${lineNumber}` : ''}${columnNumber ? `:${columnNumber}` : ''}`,
      undefined,
      (filename, err) => {
        console.warn(`Failed to open ${filename} in editor: ${err}`)
      },
    )
  },
}

/**
 * Opens the source file of an `open-source` request in the editor. Does nothing if the request has
 * no `source`.
 * @param options - The request and the function that opens the file.
 * @returns A promise that settles with the one returned by `openInEditor`.
 */
export const handleOpenSource = async ({
  data,
  openInEditor,
}: {
  data: OpenSourceData
  openInEditor: EditorConfig['open']
}) => {
  const { source, line, column } = data.data
  const lineNum = line ? `${line}` : undefined
  const columnNum = column ? `${column}` : undefined
  if (source) {
    return openInEditor(source, lineNum, columnNum)
  }
}
