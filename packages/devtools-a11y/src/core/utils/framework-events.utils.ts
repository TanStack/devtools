// cspell:ignore clickfalse

/**
 * Finds the events that an element handles through Preact, Vue, Svelte, Solid or Angular.
 *
 * The DOM does not expose listeners, and Svelte and Solid attach theirs to the root of the app
 * instead of the element. So this reads what each framework keeps on the element for itself.
 * Listeners added in any other way are not found.
 */

/**
 * The part of the debugging functions of Angular that is used here.
 * @see https://angular.dev/api/core/globals/getListeners
 */
interface AngularDebugUtils {
  getListeners?: (
    element: Element,
  ) => Array<{ name: string; type: 'dom' | 'output' }>
}

/**
 * Returns the names of the handlers in an object that has them by name.
 * @param handlers - The object, or any other value if the element has none.
 * @returns The names whose handler is set. Frameworks can keep the name of a removed handler.
 */
function getHandlerNames(handlers: unknown): Array<string> {
  if (!handlers || typeof handlers !== 'object') {
    return []
  }
  return Object.entries(handlers)
    .filter(([, handler]) => handler)
    .map(([name]) => name)
}

/**
 * Returns the events that Preact handles on an element. Listeners for the capture phase are left
 * out, like those of React.
 * @param element - The element to check.
 * @returns The names of the events.
 */
function getPreactEvents(element: Element): Array<string> {
  // The names are those of the minified `_listeners`, which every build of Preact uses
  const { __e: handlers, l: handlersV10 } = element as {
    __e?: unknown
    l?: unknown
  }

  return [
    // Preact 11 uses the name of the prop, like `onClick`
    ...getHandlerNames(handlers)
      .filter((name) => name.startsWith('on') && !name.endsWith('Capture'))
      .map((name) => name.slice(2).toLowerCase()),
    // Preact 10 uses the event and whether it is for the capture phase, like `clickfalse`
    ...getHandlerNames(handlersV10)
      .filter((name) => name.endsWith('false'))
      .map((name) => name.slice(0, -'false'.length)),
  ]
}

/**
 * Returns the events that Vue handles on an element. Listeners for the capture phase are left out,
 * like those of React.
 * @param element - The element to check.
 * @returns The names of the events.
 */
function getVueEvents(element: Element): Array<string> {
  return (
    getHandlerNames(getOwnValue(element, '_vei'))
      // The names are like `onClick`, with the modifiers at the end, like `onClickOnce`
      .map((name) => name.replace(/(?:Once|Passive)+$/, ''))
      .filter((name) => name.startsWith('on') && !name.endsWith('Capture'))
      // Vue turns `onKeyDown` into `key-down`, so only the first letter can differ
      .map((name) => name.charAt(2).toLowerCase() + name.slice(3))
  )
}

/**
 * Returns the events that Svelte handles on an element, for those it delegates. The others are added
 * to the element with `addEventListener`.
 * @param element - The element to check.
 * @returns The names of the events.
 */
function getSvelteEvents(element: Element): Array<string> {
  return [
    ...getHandlerNames(getOwnValue(element, 'events')),
    // Older versions of Svelte 5 set a property for each event, like `__click`
    ...getHandlerNames(element)
      .filter((name) => name.startsWith('__'))
      .map((name) => name.slice(2)),
  ]
}

/**
 * Returns the events that Solid handles on an element, for those it delegates. The others are added
 * to the element with `addEventListener`.
 * @param element - The element to check.
 * @returns The names of the events.
 */
function getSolidEvents(element: Element): Array<string> {
  // Solid sets a property for each event, like `_$$click`
  return getHandlerNames(element)
    .filter((name) => name.startsWith('_$$'))
    .map((name) => name.slice(3))
}

/**
 * Returns the events that Angular handles on an element. Angular keeps nothing on the element that
 * tells them, and only publishes the function that does in development mode.
 * @param element - The element to check.
 * @returns The names of the events.
 */
function getAngularEvents(element: Element): Array<string> {
  const { ng } = globalThis as { ng?: AngularDebugUtils }

  try {
    return (ng?.getListeners?.(element) ?? [])
      .filter(({ type }) => type === 'dom')
      .map(({ name }) => {
        // The names can have keys, like `keydown.enter`
        const [event = name] = name.split('.')
        return event
      })
  } catch {
    // It throws for elements it does not accept, such as those of another window
    return []
  }
}

/**
 * Returns the value of a property that is either a symbol or a string, depending on the version of
 * the framework that set it.
 * @param element - The element with the property.
 * @param name - The string, which is also the description of the symbol.
 * @returns The value, or `undefined` if the element does not have the property.
 */
function getOwnValue(element: Element, name: string): unknown {
  const key =
    Object.getOwnPropertySymbols(element).find(
      (symbol) => symbol.description === name,
    ) ?? name
  return (element as unknown as Record<PropertyKey, unknown>)[key]
}

/**
 * Checks whether Preact, Vue, Svelte, Solid or Angular handles one of the events on an element.
 * @param element - The element to check.
 * @param events - The names of the events, like `click`.
 * @returns `true` if a handler is found.
 */
export function hasFrameworkHandler(
  element: Element,
  events: Array<string>,
): boolean {
  return [
    getPreactEvents,
    getVueEvents,
    getSvelteEvents,
    getSolidEvents,
    getAngularEvents,
  ].some((getEvents) =>
    getEvents(element).some((event) => events.includes(event)),
  )
}
