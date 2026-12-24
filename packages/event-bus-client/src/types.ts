/**
 * The envelope every event travels in, both within a page and between the browser and the dev server.
 * @template TEventName - The type of the name the event is dispatched under.
 * @template TPayload - The type of the data sent with the event.
 */
export interface TanStackDevtoolsEvent<
  TEventName extends string,
  TPayload = any,
> {
  /**
   * The name the event is dispatched under. Events created by an `EventClient` use `pluginId:eventSuffix`.
   */
  type: TEventName
  /**
   * The data sent with the event. It is serialized to JSON to reach other tabs and the dev server, so
   * only JSON values and `bigint` arrive there intact.
   */
  payload: TPayload
  /**
   * The ID of the plugin that emitted the event, used to filter events by plugin.
   */
  pluginId?: string
}

/**
 * A union of every event in an event map, so that checking `type` narrows `payload`. `type` holds the
 * keys of the map, while the events received at runtime have the plugin ID in front of it.
 * @template TEventMap - The event map, with the payload type of each event by its suffix.
 */
export type AllDevtoolsEvents<TEventMap extends Record<string, any>> = {
  [Key in keyof TEventMap & string]: TanStackDevtoolsEvent<Key, TEventMap[Key]>
}[keyof TEventMap & string]
