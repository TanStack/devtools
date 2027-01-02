# @tanstack/devtools-event-bus

## 0.5.0

### Minor Changes

- [#744](https://github.com/TanStack/devtools/pull/744) [`b97a112`](https://github.com/TanStack/devtools/commit/b97a1124539bf8d81e9fcc02bcbcb140e1b06386) - Refuse event bus requests from other websites over WebSocket, server-sent events and POST. Localhost, IP addresses of the machine, the configured `host`, hosts listed in the `allowedHosts` of the dev server, the host of `client.webSocketURL` in Rspack, and origins listed in Vite's `server.cors.origin` are allowed, as are clients without an `Origin` header. Add other pages with the new `allowedHosts` and `allowedOrigins` options of `eventBusConfig`. Allowed pages can now also send events when they fall back to server-sent events.

- [#734](https://github.com/TanStack/devtools/pull/734) [`e6f39c3`](https://github.com/TanStack/devtools/commit/e6f39c32e45f2cb468417feb0c8802b535fe15de) - Report why the event bus could not start instead of failing silently. `ServerEventBus.start()` now rejects when the server cannot listen, for example on an unknown host or a port that needs more permissions, and a later `start()` tries again. It also rejects when `stop()` is called before the server listens. The Vite dev server, which used to hang in that case, logs the error and starts without the event bus. The Rspack plugin logs the error too.

  If you call `ServerEventBus.start()` yourself, handle the rejection, for example with `.catch()`. Node.js ends the process on an unhandled one, while the promise used to stay pending.

- [#746](https://github.com/TanStack/devtools/pull/746) [`49b9a7d`](https://github.com/TanStack/devtools/commit/49b9a7d8be509cf26cb4c4e04f93eda220408e08) - Refuse requests from other websites to the dev server endpoints that open source files and pipe console logs, with the same `allowedHosts` and `allowedOrigins` as the event bus. "Go to Source" links in the browser console ask before they open the file if the app is not open on `localhost`. Export `checkAccess` from `@tanstack/devtools-event-bus/server`.

### Patch Changes

- [#730](https://github.com/TanStack/devtools/pull/730) [`69360a1`](https://github.com/TanStack/devtools/commit/69360a1d586dff330f6b083f1e3da036d79cb5cb) - Keep the Vite dev server running when the browser posts an event with `server.https` enabled, and stop Vite from writing its own response into the server-sent events of the event bus.

- [#741](https://github.com/TanStack/devtools/pull/741) [`e405fe6`](https://github.com/TanStack/devtools/commit/e405fe6560dbae8e6c13366ff5ac572687f28a4f) - Keep events flowing between the browser and the dev server after the dev server restarts. The event bus now attaches to the new server when `httpServer` is set, as with Vite's `server.https`, and returns the port in use when it reuses the server it already started.

- [#750](https://github.com/TanStack/devtools/pull/750) [`117e84a`](https://github.com/TanStack/devtools/commit/117e84a112cbb2e84c000e21fe1be60bc70b00e2) - Connect the devtools to the dev server over WebSocket when `server.https` is used together with `@cloudflare/vite-plugin`, which closed the connection of the event bus.

- [#748](https://github.com/TanStack/devtools/pull/748) [`bf3119e`](https://github.com/TanStack/devtools/commit/bf3119e4c8ee4c8abbe46d79da5c15843a517def) - Send events without a preflight request when the client falls back to server-sent events. With `server.https`, Vite answered that request with its own CORS settings, so events from pages in `allowedOrigins` were lost.

## 0.4.3

### Patch Changes

- [#500](https://github.com/TanStack/devtools/pull/500) [`2df2e04`](https://github.com/TanStack/devtools/commit/2df2e04080cb5f8a46d11c0466ec4fc763095bc2) - Honor explicit client connection options when bundlers inject event bus defaults.

## 0.4.2

### Patch Changes

- [#466](https://github.com/TanStack/devtools/pull/466) [`73983a7`](https://github.com/TanStack/devtools/commit/73983a7d7e8eaa8800322f476130df3ed4329685) - Fix the plugin marketplace rendering empty ("No additional plugins available")
  when it should list installable plugins.
  - The client event bus no longer silently drops events emitted while its
    WebSocket is still connecting. Such events are now queued and flushed once
    the socket opens, so the marketplace's `mounted` request reliably reaches the
    server bus.
  - The marketplace now re-requests `package.json` every time it is opened and
    retries until the data arrives, so re-opening always re-fetches the plugin
    list.
  - Added TanStack AI Devtools (`@tanstack/react-ai-devtools`) to the plugin
    marketplace registry.

## 0.4.1

### Patch Changes

- fix issues with https servers and console piping ([#343](https://github.com/TanStack/devtools/pull/343))

## 0.4.0

### Minor Changes

- fix issues with apps dying if the server port is not available for the event bus ([#297](https://github.com/TanStack/devtools/pull/297))

## 0.3.3

### Patch Changes

- fixed an issue where bigInt was not parsed properly ([#231](https://github.com/TanStack/devtools/pull/231))

## 0.3.2

### Patch Changes

- fix issue with broadcast channel not emitting functions properly and failing ([#106](https://github.com/TanStack/devtools/pull/106))

## 0.3.1

### Patch Changes

- fix a bug for server event bus not connecting with clients properly ([#88](https://github.com/TanStack/devtools/pull/88))

## 0.3.0

### Minor Changes

- removed CJS support, added detached mode to devtools ([#70](https://github.com/TanStack/devtools/pull/70))

## 0.2.2

### Patch Changes

- Add devtools vite plugin for enhanced functionalities ([#53](https://github.com/TanStack/devtools/pull/53))

## 0.2.1

### Patch Changes

- add queued events to event bus ([#18](https://github.com/TanStack/devtools/pull/18))

## 0.2.0

### Minor Changes

- Added event bus functionality into @tanstack/devtools ([#11](https://github.com/TanStack/devtools/pull/11))
  - @tanstack/devtools now comes with an integrated Event Bus on the Client.
  - The Event Bus allows for seamless communication between different parts of your running application
    without tight coupling.
  - Exposed APIs for publishing and subscribing to events.
  - Added config for the client event bus
