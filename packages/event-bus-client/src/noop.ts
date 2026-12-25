import type { EventClient } from './plugin'
import type { AllDevtoolsEvents, TanStackDevtoolsEvent } from './types'

/** Maps a type to its public members only (drops `#private`/`private`). */
type PublicSurface<T> = { [K in keyof T]: T[K] }

/**
 * A no-op implementation of `EventClient` with an identical public API.
 *
 * The package root export resolves to this class outside of development (see
 * `index.ts`), so production bundlers can tree-shake the real client away.
 * Authors who want devtools events in production should import the real client
 * from `@tanstack/devtools-event-client/production` instead.
 */
export class EventClientNoOp<
  TEventMap extends Record<string, any>,
> implements PublicSurface<EventClient<TEventMap>> {
  #pluginId: string

  constructor({
    pluginId,
  }: {
    pluginId: string
    debug?: boolean
    reconnectEveryMs?: number
    enabled?: boolean
  }) {
    this.#pluginId = pluginId
  }

  /**
   * Returns the ID the client was created with, like the real client.
   * @returns The `pluginId` passed to the constructor.
   */
  getPluginId() {
    return this.#pluginId
  }

  /**
   * Builds an event the same way as the real client.
   * @param eventSuffix - The event name without the plugin ID.
   * @param payload - The data to put in the event.
   * @returns The event, with the plugin ID in front of the suffix as its `type`.
   */
  createEventPayload<TEvent extends keyof TEventMap & string>(
    eventSuffix: TEvent,
    payload: TEventMap[TEvent],
  ) {
    return {
      type: `${this.#pluginId}:${eventSuffix}`,
      payload,
      pluginId: this.#pluginId,
    }
  }

  /**
   * Drops the event.
   * @param _eventSuffix - The event name without the plugin ID. Unused.
   * @param _payload - The data to send with the event. Unused.
   */
  emit<TEvent extends keyof TEventMap & string>(
    _eventSuffix: TEvent,
    _payload: TEventMap[TEvent],
  ): void {}

  /**
   * Registers nothing, so the callback is never called.
   * @param _eventSuffix - The event name without the plugin ID. Unused.
   * @param _cb - The listener. Unused.
   * @param _options - The listener options. Unused.
   * @returns A function that does nothing.
   */
  on<TEvent extends keyof TEventMap & string>(
    _eventSuffix: TEvent,
    _cb: (event: TanStackDevtoolsEvent<TEvent, TEventMap[TEvent]>) => void,
    _options?: {
      withEventTarget?: boolean
    },
  ) {
    return () => {}
  }

  /**
   * Registers nothing, so the callback is never called.
   * @param _cb - The listener. Unused.
   * @returns A function that does nothing.
   */
  onAll(_cb: (event: TanStackDevtoolsEvent<string, any>) => void) {
    return () => {}
  }

  /**
   * Registers nothing, so the callback is never called.
   * @param _cb - The listener. Unused.
   * @returns A function that does nothing.
   */
  onAllPluginEvents(_cb: (event: AllDevtoolsEvents<TEventMap>) => void) {
    return () => {}
  }
}
