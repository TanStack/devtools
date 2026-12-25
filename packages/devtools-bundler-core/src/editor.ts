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

/**
 * The editor used when none is configured. It opens files with `launch-editor`.
 */
export const DEFAULT_EDITOR_CONFIG: EditorConfig = {
  name: 'VSCode',
  open: async (path, lineNumber, columnNumber) => {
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
