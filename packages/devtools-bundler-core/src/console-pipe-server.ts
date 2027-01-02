import { createServer } from 'node:http'
import { handleDevToolsRequest } from './utils'
import type { AddressInfo } from 'node:net'

type ServerLogsHandler = (entries: Array<any>) => void

declare global {
  // On `globalThis`, like the server of the event bus, so that every dev server
  // of the process finds it, also when the package is loaded more than once.
  var __TANSTACK_DEVTOOLS_CONSOLE_PIPE__:
    | { url: Promise<string | null>; handlers: Set<ServerLogsHandler> }
    | undefined
}

/**
 * A connection to the server that receives console entries from the app's server runtime.
 */
export type ConsolePipeConnection = {
  /**
   * The origin to pass to `generateConsolePipeCode`.
   */
  url: string
  /**
   * Stops passing entries on. The server itself keeps running.
   */
  disconnect: () => void
}

/**
 * Receives the logs of the app's server runtime on a plain HTTP server. It is needed when the dev
 * server uses HTTPS: `fetch` on the server rejects a certificate it does not trust, such as a
 * self-signed one.
 *
 * The process has a single server, which is started on the first call and never closed. Code that
 * already runs on the server keeps posting to the URL it was built with, so that URL has to stay
 * the same when the dev server restarts. The server does not keep the process alive.
 * @param onServerConsolePipe - Called with the entries of every request.
 * @returns The connection, or `null` if the server could not listen.
 */
export async function connectConsolePipeServer(
  onServerConsolePipe: ServerLogsHandler,
): Promise<ConsolePipeConnection | null> {
  const pipe = (globalThis.__TANSTACK_DEVTOOLS_CONSOLE_PIPE__ ??= startServer())
  const url = await pipe.url
  if (!url) {
    // Let the next dev server try again.
    globalThis.__TANSTACK_DEVTOOLS_CONSOLE_PIPE__ = undefined
    return null
  }

  pipe.handlers.add(onServerConsolePipe)
  return {
    url,
    disconnect: () => {
      pipe.handlers.delete(onServerConsolePipe)
    },
  }
}

/**
 * Starts the server on a free port of the loopback interface.
 * @returns The handlers it calls, and its origin once it listens or `null` if it cannot.
 */
function startServer() {
  const handlers = new Set<ServerLogsHandler>()

  const server = createServer((req, res) => {
    const refuse = (statusCode: number) => {
      res.statusCode = statusCode
      res.end()
    }
    // Browsers add this header to every POST, server runtimes do not. Without
    // this, any web page could write to the console of the app.
    if (req.headers.origin) {
      refuse(403)
      return
    }
    if (req.method !== 'POST' || req.url !== '/__tsd/console-pipe/server') {
      refuse(404)
      return
    }
    handleDevToolsRequest(req, res, () => refuse(404), {
      onServerConsolePipe: (entries) => {
        handlers.forEach((handler) => handler(entries))
      },
    })
  })
  server.unref()

  const url = new Promise<string | null>((resolve) => {
    server.on('error', () => resolve(null))
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as AddressInfo
      resolve(`http://127.0.0.1:${port}`)
    })
  })

  return { url, handlers }
}
