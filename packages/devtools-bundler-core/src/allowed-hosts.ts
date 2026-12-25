import { isIPv6 } from 'node:net'
import { domainToASCII } from 'node:url'

type AllowedHosts = string | Array<string> | boolean | undefined

const getNames = (sources: Array<AllowedHosts>) =>
  sources.flat().filter((name) => typeof name === 'string')

/**
 * Combines the `allowedHosts` settings of the event bus and the dev server.
 * @param sources - The settings, each a name, a list of names, or `true` to allow every host.
 * `false` and `undefined` add nothing.
 * @returns All names, or `true` if a source allows every host. Pass the same sources to
 * {@link getNamedOrigins} to keep the names then.
 */
export const mergeAllowedHosts = (
  ...sources: Array<AllowedHosts>
): Array<string> | true => sources.includes(true) || getNames(sources)

/**
 * Finds the origins that {@link mergeAllowedHosts} drops when a source allows every host. `true`
 * allows no origins, so those of the named hosts have to be allowed separately.
 * @param sources - The settings given to {@link mergeAllowedHosts}. A name that starts with `.` also
 * matches its subdomains.
 * @returns A pattern for the origins of each name, or nothing if no source allows every host.
 */
export const getNamedOrigins = (
  ...sources: Array<AllowedHosts>
): Array<RegExp> => {
  if (!sources.includes(true)) return []
  return getNames(sources).flatMap((entry) => {
    const isWildcard = entry.startsWith('.')
    const configured = isWildcard ? entry.slice(1) : entry
    // `domainToASCII` would drop the path of an entry that is not a name
    if (/[/?#@\\]/.test(configured)) return []
    // Browsers send names in ASCII, and IPv6 addresses in their short form. Invalid names have neither.
    const host = isIPv6(configured) ? `[${configured}]` : configured
    const name = (domainToASCII(host) || host)
      .replace(/^\[|\]$|\.$/g, '')
      .replace(/[\\^$.*+?()[\]{}|]/g, '\\$&')
    if (name === '') return []
    const subdomains = isWildcard ? '(?:[^/?#@:]+\\.)?' : ''
    return new RegExp(
      `^[a-z][a-z0-9+.-]*://\\[?${subdomains}${name}\\.?\\]?(?::\\d+)?$`,
      'i',
    )
  })
}
