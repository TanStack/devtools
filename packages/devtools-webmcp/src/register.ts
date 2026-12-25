import type { DevtoolsTool, RegisterDevtoolsToolsOptions } from './types'

const legalNamePattern = /^[A-Za-z0-9_.-]+$/
const maxFullNameLength = 128
const registrations = new Map<string, AbortController>()

interface WebMcpToolAnnotations {
  debugging: true
  readOnlyHint?: boolean
  untrustedContentHint?: boolean
  consequentialHint?: boolean
}

interface WebMcpToolRegistration {
  name: string
  title?: string
  description: string
  inputSchema?: Record<string, unknown>
  annotations: WebMcpToolAnnotations
  execute: (input: unknown, browserArg?: unknown) => unknown | Promise<unknown>
}

interface RegisterableModelContext {
  registerTool: (
    tool: WebMcpToolRegistration,
    options: { signal: AbortSignal },
  ) => unknown
}

/**
 * Does nothing. Returned when no tools were registered, so the caller can always call the cleanup.
 */
function noopCleanup() {}

/**
 * Checks whether a value can be part of a browser tool name. An empty string cannot.
 * @param value - The plugin ID, instance ID or tool name.
 * @returns `true` if the value only has legal characters.
 */
function isLegalNamePart(value: string) {
  return legalNamePattern.test(value)
}

/**
 * Treats an empty `instanceId` as an omitted one.
 * @param instanceId - The value from the options.
 * @returns The `instanceId`, or `undefined` if it is empty.
 */
function normalizedInstanceId(instanceId: string | undefined) {
  if (instanceId === undefined || instanceId === '') {
    return undefined
  }
  return instanceId
}

/**
 * Builds the key of a plugin instance in `registrations`.
 * @param pluginId - The plugin ID from the options.
 * @param instanceId - The normalized instance ID.
 * @returns A key that no other pair of IDs has.
 */
function registrationKey(pluginId: string, instanceId: string | undefined) {
  if (instanceId === undefined) {
    return pluginId
  }
  // `\0` is not a legal name character, so two pairs cannot share a key.
  return `${pluginId}\0${instanceId}`
}

/**
 * Builds the full name of a tool, with its parts joined by dots.
 * @param pluginId - The plugin ID from the options.
 * @param instanceId - The normalized instance ID. It is left out when `undefined`.
 * @param name - The name of the tool within the plugin.
 * @returns The name to register in the browser.
 */
function browserToolName(
  pluginId: string,
  instanceId: string | undefined,
  name: string,
) {
  if (instanceId === undefined) {
    return `${pluginId}.${name}`
  }
  return `${pluginId}.${instanceId}.${name}`
}

/**
 * Narrows a global object to one that has a `modelContext`, whatever its value is.
 * @param host - The `document` or `navigator`.
 * @returns `true` if the browser defines `modelContext` on it.
 */
function hasModelContextKey(host: object): host is { modelContext?: unknown } {
  return 'modelContext' in host
}

/**
 * Reads `modelContext` from a global object.
 * @param host - The `document` or `navigator`, or `undefined` outside the browser.
 * @returns The unchecked `modelContext`, or `undefined` if there is none.
 */
function modelContextOf(host: object | undefined) {
  if (host === undefined || !hasModelContextKey(host)) {
    return undefined
  }
  return host.modelContext
}

/**
 * Looks up a global object without throwing when it does not exist, as on the server.
 * @param name - The global variable to read.
 * @returns The global object, or `undefined`.
 */
function globalHost(name: 'document' | 'navigator') {
  if (name === 'document') {
    if (typeof document === 'undefined') {
      return undefined
    }
    return document
  }
  if (typeof navigator === 'undefined') {
    return undefined
  }
  return navigator
}

/**
 * Checks whether a `modelContext` supports registering tools.
 * @param context - The unchecked value from the browser.
 * @returns `true` if it has a `registerTool` method.
 */
function hasRegisterTool(
  context: unknown,
): context is RegisterableModelContext {
  const isObject = typeof context === 'object' && context !== null
  if (!isObject) {
    return false
  }
  if (!('registerTool' in context)) {
    return false
  }
  return typeof context.registerTool === 'function'
}

/**
 * Finds the WebMCP API of the browser. `document.modelContext` is preferred over
 * `navigator.modelContext`.
 * @returns The first one with a `registerTool` method, or `undefined` if WebMCP is not available.
 */
function readModelContext() {
  const documentContext = modelContextOf(globalHost('document'))
  if (hasRegisterTool(documentContext)) {
    return documentContext
  }
  const navigatorContext = modelContextOf(globalHost('navigator'))
  if (hasRegisterTool(navigatorContext)) {
    return navigatorContext
  }
  return undefined
}

/**
 * Logs that nothing is registered because of an illegal ID.
 * @param part - The option that has the illegal value.
 * @param value - The illegal value, included in the message.
 */
function logIllegalPart(part: 'pluginId' | 'instanceId', value: string) {
  console.error(
    `Devtools WebMCP skipped registration. ${part} "${value}" is not legal. Use letters, digits, "_", "-", and ".".`,
  )
}

/**
 * Checks both IDs, and logs an error for each illegal one.
 * @param pluginId - The plugin ID from the options.
 * @param instanceId - The normalized instance ID. `undefined` is legal.
 * @returns `true` if the tools can be registered.
 */
function idsAreLegal(pluginId: string, instanceId: string | undefined) {
  const pluginIdIsLegal = isLegalNamePart(pluginId)
  const instanceIdIsLegal =
    instanceId === undefined || isLegalNamePart(instanceId)

  if (!pluginIdIsLegal) {
    logIllegalPart('pluginId', pluginId)
  }
  if (instanceId !== undefined && !isLegalNamePart(instanceId)) {
    logIllegalPart('instanceId', instanceId)
  }

  return pluginIdIsLegal && instanceIdIsLegal
}

/**
 * Checks whether the name of a tool can be registered.
 * @param name - The name of the tool within the plugin.
 * @param fullName - The browser tool name, which is limited to 128 characters.
 * @returns The error message to log, or `undefined` if the name is legal.
 */
function toolSkipReason(name: string, fullName: string) {
  if (!isLegalNamePart(name)) {
    return `Devtools WebMCP skipped "${name}". The tool name is not legal. Use letters, digits, "_", "-", and ".".`
  }
  if (fullName.length > maxFullNameLength) {
    return `Devtools WebMCP skipped "${fullName}". The full name is longer than 128 characters.`
  }
  return undefined
}

/**
 * Reads the abort signal of a tool call from the second argument that the browser passes to
 * `execute`.
 * @param value - The argument from the browser, which may be missing.
 * @param fallback - The signal to use if the argument has none.
 * @returns The signal to hand to the tool.
 */
function signalFrom(value: unknown, fallback: AbortSignal) {
  if (typeof value !== 'object' || value === null) {
    return fallback
  }
  if (!('signal' in value)) {
    return fallback
  }
  if (!(value.signal instanceof AbortSignal)) {
    return fallback
  }
  return value.signal
}

/**
 * Adapts the `execute` function of a tool to the arguments of the browser, so the tool always gets
 * a signal.
 * @param tool - The tool to call.
 * @param registrationSignal - Used when the browser passes no signal. It aborts when the tools are
 * removed.
 * @returns The function to register in the browser.
 */
function wrapExecute(tool: DevtoolsTool, registrationSignal: AbortSignal) {
  return (input: unknown, browserArg?: unknown) =>
    tool.execute(input, {
      signal: signalFrom(browserArg, registrationSignal),
    })
}

/**
 * Converts a tool to the object that `registerTool` takes. An omitted `title` or `inputSchema` is
 * left out.
 * @param tool - The tool from the options.
 * @param name - The browser tool name.
 * @param signal - The signal that aborts when the tools are removed.
 * @returns The tool to register, with the `debugging` annotation set.
 */
function toRegistration(tool: DevtoolsTool, name: string, signal: AbortSignal) {
  const registration: WebMcpToolRegistration = {
    name,
    description: tool.description,
    annotations: {
      ...tool.annotations,
      debugging: true,
    },
    execute: wrapExecute(tool, signal),
  }
  if (tool.title !== undefined) {
    registration.title = tool.title
  }
  if (tool.inputSchema !== undefined) {
    registration.inputSchema = tool.inputSchema
  }
  return registration
}

/**
 * Checks whether `registerTool` returned a promise.
 * @param value - The returned value.
 * @returns `true` if the value has a `then` method.
 */
function isPromiseLike(value: unknown): value is PromiseLike<unknown> {
  if (typeof value !== 'object' && typeof value !== 'function') {
    return false
  }
  if (value === null) {
    return false
  }
  if (!('then' in value)) {
    return false
  }
  return typeof value.then === 'function'
}

/**
 * Logs an error if the browser rejects a tool later on. Does nothing if `registerTool` returned no
 * promise.
 * @param result - The value `registerTool` returned.
 * @param signal - The signal of the registration. Rejections after it aborts are ignored.
 * @param fullName - The browser tool name, for the error message.
 */
function watchRegistration(
  result: unknown,
  signal: AbortSignal,
  fullName: string,
) {
  if (!isPromiseLike(result)) {
    return
  }
  void Promise.resolve(result).then(
    () => undefined,
    (error: unknown) => {
      // The browser can reject an in-flight registerTool call after abort.
      if (signal.aborted) {
        return
      }
      console.error(`Devtools WebMCP failed to register "${fullName}".`, error)
    },
  )
}

/**
 * Registers one tool. Errors are logged instead of thrown, so the other tools still register.
 * @param modelContext - The WebMCP API of the browser.
 * @param tool - The tool from the options.
 * @param fullName - The browser tool name.
 * @param signal - The signal that removes the tool when it aborts.
 */
function registerOne(
  modelContext: RegisterableModelContext,
  tool: DevtoolsTool,
  fullName: string,
  signal: AbortSignal,
) {
  try {
    const result = modelContext.registerTool(
      toRegistration(tool, fullName, signal),
      {
        signal,
      },
    )
    watchRegistration(result, signal, fullName)
  } catch (error) {
    if (signal.aborted) {
      return
    }
    console.error(`Devtools WebMCP failed to register "${fullName}".`, error)
  }
}

/**
 * Removes the tools of a registration. Does nothing if a newer one replaced it.
 * @param key - The key from `registrationKey`.
 * @param controller - The controller of the registration to remove.
 */
function releaseRegistration(key: string, controller: AbortController) {
  if (registrations.get(key) !== controller) {
    return
  }
  registrations.delete(key)
  controller.abort()
}

/**
 * Starts a registration, and removes the tools of the previous one with the same key.
 * @param key - The key from `registrationKey`.
 * @returns The controller that removes the new tools when it aborts.
 */
function replaceRegistration(key: string) {
  const previous = registrations.get(key)
  if (previous !== undefined) {
    registrations.delete(key)
    previous.abort()
  }
  const controller = new AbortController()
  registrations.set(key, controller)
  return controller
}

/**
 * Registers WebMCP tools for one plugin on the page.
 *
 * `options.pluginId` is required. `options.instanceId` is optional.
 * An empty `instanceId` means the same as an omitted `instanceId`.
 * When `instanceId` is omitted, the browser tool name is `pluginId.name`.
 * When `instanceId` is set, the browser tool name is `pluginId.instanceId.name`.
 * The helper sets `annotations.debugging` to `true`.
 *
 * A second call with the same `pluginId` and `instanceId` replaces the previous tools.
 * The previous cleanup function then does nothing.
 *
 * This function does not throw. It writes one `console.error` for each failure. If the browser has
 * no WebMCP, it does nothing and logs nothing.
 * @param options - The IDs of the plugin, and its tools.
 * @returns A cleanup function that removes the tools.
 * @example
 * ```ts
 * const stop = registerDevtoolsTools({
 *   pluginId: 'tanstack.query',
 *   instanceId: 'main',
 *   tools: [
 *     {
 *       name: 'getQueryCache',
 *       description: 'Return a JSON summary of the query cache.',
 *       execute: (input) => summarize(input),
 *     },
 *   ],
 * })
 *
 * stop()
 * ```
 */
export function registerDevtoolsTools(options: RegisterDevtoolsToolsOptions) {
  const modelContext = readModelContext()
  if (modelContext === undefined) {
    return noopCleanup
  }

  const instanceId = normalizedInstanceId(options.instanceId)
  if (!idsAreLegal(options.pluginId, instanceId)) {
    return noopCleanup
  }

  const key = registrationKey(options.pluginId, instanceId)
  const controller = replaceRegistration(key)
  const tools = options.tools

  for (const tool of tools) {
    const fullName = browserToolName(options.pluginId, instanceId, tool.name)
    const skipReason = toolSkipReason(tool.name, fullName)
    if (skipReason !== undefined) {
      console.error(skipReason)
      continue
    }
    registerOne(modelContext, tool, fullName, controller.signal)
  }

  return () => {
    releaseRegistration(key, controller)
  }
}
