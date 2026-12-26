import { isIP, isIPv6 } from 'node:net'
import { networkInterfaces } from 'node:os'
import { domainToASCII } from 'node:url'
import type { IncomingMessage } from 'node:http'

/**
 * The settings that decide which requests {@link checkAccess} allows.
 */
export interface AccessPolicy {
  /**
   * The host the event bus or its dev server is configured with. Always allowed.
   */
  host: string
  /**
   * The names allowed in addition to localhost. `true` allows any `Host` header, but no more origins.
   */
  allowedHosts: Array<string> | true
  /**
   * The origins allowed in addition to those on an allowed host.
   */
  allowedOrigins: Array<string | RegExp>
}

/**
 * Reads the host name from a URL.
 * @param url - The URL, such as the value of an `Origin` header.
 * @returns The name in lower case and ASCII, without a port, the brackets of an IPv6 address or a
 * dot at the end, or `null` if the URL is not valid. The opaque origin `null` is not a valid URL.
 */
function getHostname(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^\[|\]$|\.$/g, '')
  } catch {
    return null
  }
}

/**
 * Checks whether only this machine can serve a page from a host name.
 * @param hostname - The name from {@link getHostname}.
 * @returns `true` for localhost, its subdomains, and the addresses of this machine.
 */
function isLocal(hostname: string): boolean {
  return (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname === '127.0.0.1' ||
    hostname === '::1' ||
    hostname === '0.0.0.0' ||
    (isIP(hostname) !== 0 &&
      Object.values(networkInterfaces()).some((addresses) =>
        addresses?.some(({ address }) => address === hostname),
      ))
  )
}

/**
 * Checks whether the settings name a host.
 * @param hostname - The name from {@link getHostname}.
 * @param policy - The settings. An entry of `allowedHosts` that starts with `.` also matches every
 * subdomain.
 * @returns `true` if the host is named. `allowedHosts: true` names none.
 */
function isConfigured(hostname: string, policy: AccessPolicy): boolean {
  const names = policy.allowedHosts === true ? [] : policy.allowedHosts
  return [policy.host, ...names].some((entry) => {
    const isWildcard = entry.startsWith('.')
    const configured = isWildcard ? entry.slice(1) : entry
    // `domainToASCII` would drop the path of an entry that is not a name
    if (/[/?#@\\]/.test(configured)) return false
    // Browsers send names in ASCII, and IPv6 addresses in their short form. Invalid names have neither.
    const host = isIPv6(configured) ? `[${configured}]` : configured
    const name = (domainToASCII(host) || host.toLowerCase()).replace(
      /^\[|\]$|\.$/g,
      '',
    )
    return (
      name !== '' &&
      (hostname === name || (isWildcard && hostname.endsWith(`.${name}`)))
    )
  })
}

/**
 * Checks whether a request may use the event bus. Its listeners can install packages and change
 * files, so a page of another website must not reach them.
 *
 * The `Host` header is checked too, because a browser sends no `Origin` with a same-origin `GET`,
 * which is what a website gets by pointing its own domain at this machine (DNS rebinding).
 * @param req - The request, also one that asks for an upgrade to a WebSocket.
 * @param policy - The settings.
 * @returns The header that is not allowed, as `name: value`, or `null` if the request is allowed.
 * Requests without an `Origin`, such as those of Node.js clients, only need an allowed `Host`.
 */
export function checkAccess(
  req: IncomingMessage,
  policy: AccessPolicy,
): string | null {
  // HTTP/2 requests have `:authority` instead of `Host`
  const host = req.headers.host ?? String(req.headers[':authority'] ?? '')
  const hostname = getHostname(`http://${host}`)
  // An IP address cannot be pointed at this machine by a website
  const isKnownHost =
    hostname !== null &&
    (isIP(hostname) !== 0 ||
      isLocal(hostname) ||
      isConfigured(hostname, policy))
  if (!isKnownHost && policy.allowedHosts !== true) {
    return `host: ${host}`
  }

  const { origin } = req.headers
  if (origin === undefined) return null

  const originHostname = getHostname(origin)
  if (
    originHostname !== null &&
    (isLocal(originHostname) ||
      isConfigured(originHostname, policy) ||
      (isKnownHost && originHostname === hostname))
  ) {
    return null
  }

  const isAllowedOrigin = policy.allowedOrigins.some((entry) =>
    // `search` ignores the `lastIndex` that `test` keeps for global patterns
    typeof entry === 'string' ? entry === origin : origin.search(entry) !== -1,
  )
  return isAllowedOrigin ? null : `origin: ${origin}`
}
