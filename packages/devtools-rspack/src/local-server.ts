import type { IncomingMessage } from 'node:http'
import type { HttpServerLike } from '@tanstack/devtools-event-bus/server'

type Listener = (...args: Array<any>) => void

// The event bus attaches to a server only once, which it can only tell if several plugins on the same
// dev server pass it the same object
const limitedServers = new WeakMap<HttpServerLike, HttpServerLike>()

/**
 * Checks whether an address is a loopback address, which other machines cannot connect from.
 * @param address - The address of a socket. IPv4 can be mapped to IPv6, such as `::ffff:127.0.0.1`.
 * @returns `true` for `::1` and all of `127.0.0.0/8`.
 */
function isLoopback(address: string | undefined): boolean {
  return address !== undefined && /^(?:::1$|(?:::ffff:)?127\.)/.test(address)
}

/**
 * Checks whether a request was sent from this machine and not passed on by a proxy or a tunnel.
 * @param req - The request, also one for an upgrade to a WebSocket.
 * @returns `true` if both ends of the connection have the same address, as only this machine can
 * connect from its own addresses, or if both are loopback addresses. Those can differ, as Linux
 * connects to `127.0.1.1` from `127.0.0.1`.
 */
function isFromThisMachine(req: IncomingMessage): boolean {
  const { headers } = req
  // An HTTP/2 request loses its socket once another listener has answered it
  const socket = req.socket as IncomingMessage['socket'] | undefined
  return (
    socket?.remoteAddress !== undefined &&
    (socket.remoteAddress === socket.localAddress ||
      (isLoopback(socket.remoteAddress) && isLoopback(socket.localAddress))) &&
    headers['x-forwarded-for'] === undefined &&
    headers.forwarded === undefined
  )
}

/**
 * Wraps the dev server for the event bus, so that the bus only gets the requests of this machine.
 * Rspack's dev server listens on all network interfaces by default, while the standalone event bus
 * only listens on localhost, and attaching the bus must not make it reachable from more places.
 * @param server - The server of the dev server.
 * @returns A server that leaves other requests to the remaining listeners of `server`. It is the same
 * one for each call with the same `server`.
 */
export function limitToThisMachine(server: HttpServerLike): HttpServerLike {
  const existing = limitedServers.get(server)
  if (existing) return existing

  const listeners = new Map<Listener, Listener>()
  const limitedServer: HttpServerLike = {
    on(event, listener) {
      const limited: Listener =
        event === 'request' || event === 'upgrade'
          ? (req, ...args) => {
              if (isFromThisMachine(req)) listener(req, ...args)
            }
          : listener
      listeners.set(listener, limited)
      server.on(event, limited)
      return this
    },
    removeListener(event, listener) {
      server.removeListener(event, listeners.get(listener) ?? listener)
      return this
    },
    address: () => server.address(),
  }
  limitedServers.set(server, limitedServer)
  return limitedServer
}
