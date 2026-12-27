import { existsSync } from 'node:fs'
import fs from 'node:fs/promises'
import { isIP } from 'node:net'
import { checkAccess } from '@tanstack/devtools-event-bus/server'
import { normalizePath } from './normalize-path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { PackageJson } from '@tanstack/devtools-client'
import type { AccessPolicy } from '@tanstack/devtools-event-bus/server'

type DevToolsRequestHandler = (data: any) => void

type NextFunction = (err?: unknown) => void

type DevToolsViteRequestOptions = {
  /**
   * The hosts and origins to allow, the same as for the event bus. Only localhost and IP addresses
   * of this machine by default.
   */
  accessPolicy?: AccessPolicy
  onOpenSource?: DevToolsRequestHandler
  onConsolePipe?: (entries: Array<any>) => void
  onServerConsolePipe?: (entries: Array<any>) => void
  onConsolePipeSSE?: (
    res: ServerResponse<IncomingMessage>,
    req: IncomingMessage,
  ) => void
}

const DEFAULT_ACCESS_POLICY: AccessPolicy = {
  host: 'localhost',
  allowedHosts: [],
  allowedOrigins: [],
}

/**
 * Checks whether a request without an `Origin` comes from another website. Browsers send no `Origin`
 * with links, images and frames.
 * @param req - The request.
 * @returns `true` if the browser reports another site, or another origin of the same site. The latter
 * is trusted on localhost and IP addresses, where it can only be another port, but the subdomains of
 * a domain can belong to someone else.
 */
const isFromOtherWebsite = (req: IncomingMessage) => {
  if (req.headers.origin !== undefined) return false
  const site = req.headers['sec-fetch-site']
  if (site !== 'same-site') return site === 'cross-site'
  // HTTP/2 requests have `:authority` instead of `Host`
  const url = `http://${req.headers.host ?? req.headers[':authority']}`
  // `allowedHosts: true` also allows a `Host` that is not valid
  if (!URL.canParse(url)) return true
  const hostname = new URL(url).hostname.replace(/^\[|\]$|\.$/g, '')
  return isIP(hostname) === 0 && !/(?:^|\.)localhost$/.test(hostname)
}

/**
 * Creates the page that asks before a file is opened for a link on another website. Its button sends
 * a `POST` to the URL of the page, which is a same-origin request. It does not use a form, because
 * browsers do not let a script close a tab that has navigated. If the `POST` is refused, the page shows
 * why.
 * @param source - The source location to show.
 * @returns The HTML.
 */
const createConfirmPage = (source: string) => {
  const escaped = source.replace(/[&<>]/g, (char) => `&#${char.charCodeAt(0)};`)
  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Open in editor</title>
<style>:root { color-scheme: light dark; font-family: system-ui, sans-serif }</style>
<p>A link on another address wants to open this file in your editor:</p>
<p><code>${escaped}</code></p>
<p>Only continue if you clicked the link in the console of your app.</p>
<button onclick="fetch(location.href, { method: 'POST' }).then(async (res) => res.ok ? window.close() : (document.body.textContent = await res.text()))">Open in editor</button>
</html>`
}

/**
 * Handles a dev server request to one of the `__tsd` endpoints: opening a source file and piping
 * console output. Any other `__tsd` request is answered with `OK` after its JSON body was passed to
 * `onOpenSource`. Other requests, and piping without a matching handler, go to `next`.
 *
 * Requests from other websites are refused with status 403, except for a link to `open-source`,
 * which gets a page that asks first. A link in the browser console looks like one if the app is not
 * open on localhost.
 * @param req - The request. Its body is read for console and other `__tsd` requests.
 * @param res - The response. It is ended here unless the request goes to `next` or opens the event
 * stream.
 * @param next - Passes the request on to the next middleware.
 * @param cbOrOptions - The handlers to call, or only the one for opening source files.
 * @returns Nothing useful. The body is read after the function has returned.
 */
export const handleDevToolsRequest = (
  req: IncomingMessage & { url?: string },
  res: ServerResponse<IncomingMessage>,
  next: NextFunction,
  cbOrOptions: DevToolsRequestHandler | DevToolsViteRequestOptions,
) => {
  // Normalize to options object for backward compatibility
  const options: DevToolsViteRequestOptions =
    typeof cbOrOptions === 'function'
      ? { onOpenSource: cbOrOptions }
      : cbOrOptions

  if (!req.url?.includes('__tsd')) {
    return next()
  }

  const refused = checkAccess(
    req,
    options.accessPolicy ?? DEFAULT_ACCESS_POLICY,
  )
  if (refused !== null) {
    res.statusCode = 403
    res.setHeader('Content-Type', 'text/plain')
    res.end(
      `Refused a request with ${JSON.stringify(refused)}. If you trust it, add it to 'allowedHosts' or 'allowedOrigins' in 'eventBusConfig'.`,
    )
    return
  }

  const isOtherWebsite = isFromOtherWebsite(req)
  const isOpenSource = req.url.includes('__tsd/open-source')
  // `document` is a whole tab. A frame could hide the page that asks.
  if (
    isOtherWebsite &&
    !(isOpenSource && req.headers['sec-fetch-dest'] === 'document')
  ) {
    res.statusCode = 403
    res.end()
    return
  }

  // Handle open-source requests
  if (isOpenSource) {
    const searchParams = new URLSearchParams(req.url.split('?')[1])

    const source = searchParams.get('source') ?? ''
    const parsed = parseOpenSourceParam(source)
    if (!parsed) {
      res.statusCode = 400
      res.end()
      return
    }
    const { file, line, column } = parsed

    if (isOtherWebsite) {
      res.setHeader('Content-Type', 'text/html')
      res.end(createConfirmPage(source))
      return
    }

    options.onOpenSource?.({
      type: 'open-source',
      routine: 'open-source',
      data: {
        source: file ? resolveSourceFile(file) : undefined,
        line,
        column,
      },
    })
    res.setHeader('Content-Type', 'text/html')
    res.write(`<script> window.close(); </script>`)
    res.end()
    return
  }

  // Handle console-pipe SSE endpoint (browser subscribes to server logs)
  if (req.url.includes('__tsd/console-pipe/sse') && req.method === 'GET') {
    if (options.onConsolePipeSSE) {
      options.onConsolePipeSSE(res, req)
      return
    }
    return next()
  }

  // Handle server console-pipe POST endpoint (from app server runtime)
  if (req.url.includes('__tsd/console-pipe/server') && req.method === 'POST') {
    if (options.onServerConsolePipe) {
      let body = ''
      req.on('data', (chunk: Buffer) => {
        body += chunk.toString()
      })
      req.on('end', () => {
        try {
          const { entries } = JSON.parse(body)
          options.onServerConsolePipe!(entries)
          res.statusCode = 200
          res.end('OK')
        } catch {
          res.statusCode = 400
          res.end('Bad Request')
        }
      })
      return
    }
    return next()
  }

  // Handle console-pipe POST endpoint (from client)
  if (req.url.includes('__tsd/console-pipe') && req.method === 'POST') {
    if (options.onConsolePipe) {
      let body = ''
      req.on('data', (chunk: Buffer) => {
        body += chunk.toString()
      })
      req.on('end', () => {
        try {
          const { entries } = JSON.parse(body)
          options.onConsolePipe!(entries)
          res.statusCode = 200
          res.end('OK')
        } catch {
          res.statusCode = 400
          res.end('Bad Request')
        }
      })
      return
    }
    return next()
  }

  const chunks: Array<any> = []
  req.on('data', (chunk) => {
    chunks.push(chunk)
  })
  req.on('end', () => {
    const dataToParse = Buffer.concat(chunks)
    try {
      const parsedData = JSON.parse(dataToParse.toString())
      options.onOpenSource?.(parsedData)
    } catch (e) {}
    res.write('OK')
    res.end()
  })
}

/**
 * Turns the file of an `open-source` request into an absolute path.
 *
 * Injected sources are relative to cwd. A file outside cwd (a monorepo package,
 * or Vite run from another directory) keeps its absolute path instead.
 * @param file - The path from the request.
 * @returns The path inside cwd, unless only the path as given exists. It always has forward
 * slashes.
 */
const resolveSourceFile = (file: string) => {
  const fromCwd = normalizePath(`${process.cwd()}/${file}`)
  return existsSync(fromCwd) || !existsSync(file)
    ? fromCwd
    : normalizePath(file)
}

/**
 * Splits a source location such as `/src/app.tsx:12:3` into its parts.
 * @param source - The location. The file name may contain colons.
 * @returns The file, and the line and column as strings, or `null` if the line or column is
 * missing.
 */
export const parseOpenSourceParam = (source: string) => {
  // Capture everything up to the last two colon-separated numeric parts as the file.
  // This supports filenames that may themselves contain colons.
  const parts = source.match(/^(.+):(\d+):(\d+)$/)

  if (!parts) return null

  const [, file, line, column] = parts
  return { file, line, column }
}

/**
 * Reads a text file.
 * @param filePath - The path of the file, read as UTF-8.
 * @returns The content, or `null` if the file cannot be read.
 */
const tryReadFile = async (filePath: string) => {
  try {
    const data = await fs.readFile(filePath, 'utf-8')
    return data
  } catch (error) {
    return null
  }
}

/**
 * Parses JSON without throwing.
 * @param jsonString - The text to parse.
 * @returns The value, which is not checked against `T`, or `null` if the text is empty or not valid
 * JSON.
 */
export const tryParseJson = <T extends any>(
  jsonString: string | null | undefined,
) => {
  if (!jsonString) {
    return null
  }
  try {
    const result = JSON.parse(jsonString)
    return result as T
  } catch (error) {
    return null
  }
}

/**
 * Reads the `package.json` in the working directory.
 * @returns The parsed file, or `null` if it is missing or not valid JSON.
 */
export const readPackageJson = async () =>
  tryParseJson<PackageJson>(await tryReadFile(process.cwd() + '/package.json'))

/**
 * Extracts and formats the source location from enhanced client console logs.
 * Instead of stripping the prefix entirely, we extract the file:line:column
 * from the "Go to Source" URL and use that as a prefix.
 *
 * Enhanced logs format (two variants):
 * 1. ['%cLOG%c %cGo to Source: http://...?source=%2Fsrc%2F...%c \n → ', 'color:...', 'color:...', 'color:...', 'color:...', 'message']
 * 2. ['\x1b[...]%s\x1b[...]', '%cLOG%c %cGo to Source: ...%c \n → ', 'color:...', 'color:...', 'color:...', 'color:...', 'message']
 *
 * Output: `['src/components/Header.tsx:26:13', 'message']`.
 * @param args - The arguments of the console call.
 * @param formatSourceLocation - Changes how the location is shown, for example to add a color.
 * @returns The location followed by the logged values, or `args` itself if it is not an enhanced
 * log.
 */
export const stripEnhancedLogPrefix = (
  args: Array<unknown>,
  formatSourceLocation?: (location: string) => unknown,
): Array<unknown> => {
  if (args.length === 0) return args

  // Find the arg that contains the Go to Source URL
  let sourceArgIndex = -1
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]
    if (typeof arg === 'string' && arg.includes('__tsd/open-source?source=')) {
      sourceArgIndex = i
      break
    }
  }

  // If no source URL found, return args as-is (not an enhanced log)
  if (sourceArgIndex === -1) {
    return args
  }

  const sourceArg = args[sourceArgIndex] as string

  // Extract the source from the "Go to Source" URL
  // URL format: http://localhost:3000/__tsd/open-source?source=%2Fsrc%2Ffile.tsx%3A26%3A13%c
  // Note: The URL ends with %c which is a console format specifier, not URL encoding
  let sourceLocation = ''
  const sourceMatch = sourceArg.match(/source=([^&\s]+?)%c/)
  if (sourceMatch?.[1]) {
    try {
      sourceLocation = decodeURIComponent(sourceMatch[1])
      // Remove leading slash if present
      if (sourceLocation.startsWith('/')) {
        sourceLocation = sourceLocation.slice(1)
      }
    } catch {
      // If decoding fails, leave it empty
    }
  }

  // Count %c markers in the source arg to know how many style args follow it
  const styleCount = (sourceArg.match(/%c/g) || []).length

  // The actual user args start after the source arg and all its style args
  const userArgsStart = sourceArgIndex + 1 + styleCount

  // Build the result: source location prefix + remaining args (the actual user data)
  const result: Array<unknown> = []

  // Add source location as prefix if we found one
  if (sourceLocation) {
    result.push(
      formatSourceLocation
        ? formatSourceLocation(sourceLocation)
        : sourceLocation,
    )
  }

  // Add remaining args (the actual user data)
  for (let i = userArgsStart; i < args.length; i++) {
    result.push(args[i])
  }

  return result.length > 0 ? result : args
}
