/**
 * Hints about a tool. They are sent to the browser as they are, and this package does not act on
 * them.
 */
export interface DevtoolsToolAnnotations {
  /**
   * Whether the tool only reads data and changes nothing.
   */
  readOnlyHint?: boolean
  /**
   * Whether the result can contain content from an untrusted source.
   */
  untrustedContentHint?: boolean
  /**
   * Whether running the tool has significant effects.
   */
  consequentialHint?: boolean
}

/**
 * A tool that an agent in the browser can call. Its input is not checked against `inputSchema`.
 * @template TInput - The type of the input that `execute` receives.
 */
export interface DevtoolsTool<TInput = any> {
  /**
   * The last part of the browser tool name, after the plugin ID and the instance ID. It can only
   * contain ASCII letters, digits, `_`, `-` and `.`. The tool is skipped if it has other
   * characters, or if the full name is longer than 128 characters.
   */
  name: string
  /**
   * A label for people to read. If omitted, none is sent to the browser.
   */
  title?: string
  /**
   * What the tool does and when to use it. The agent reads this text.
   */
  description: string
  /**
   * A JSON Schema of the input. It has to be serializable to JSON, or the browser rejects the tool.
   */
  inputSchema?: Record<string, unknown>
  /**
   * Hints for the browser and the agent. `debugging: true` is always added to them.
   */
  annotations?: DevtoolsToolAnnotations
  /**
   * Runs the tool and returns its result, or a promise of it, which has to be serializable to JSON.
   * `signal` is the one the browser passes, or else one that aborts when the tools are removed.
   */
  execute: (
    input: TInput,
    options: { signal: AbortSignal },
  ) => unknown | Promise<unknown>
}

/**
 * Options for `registerDevtoolsTools`.
 */
export interface RegisterDevtoolsToolsOptions {
  /**
   * The ID of the plugin, and the first part of the browser tool names. It can only contain ASCII
   * letters, digits, `_`, `-` and `.`. Otherwise nothing is registered.
   */
  pluginId: string
  /**
   * Tells apart several instances of the same plugin on a page. It becomes the second part of the
   * browser tool names, and has the same limits as `pluginId`. An empty string counts as omitted.
   */
  instanceId?: string
  /**
   * The tools to register. They replace the ones registered before with the same `pluginId` and
   * `instanceId`, so an empty array removes those.
   */
  tools: Array<DevtoolsTool>
}
