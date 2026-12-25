/**
 * Combines the `allowedHosts` settings of the event bus and the dev server.
 * @param sources - The settings, each a name, a list of names, or `true` to allow every host.
 * `false` and `undefined` add nothing.
 * @returns All names, or `true` if a source allows every host.
 */
export const mergeAllowedHosts = (
  ...sources: Array<string | Array<string> | boolean | undefined>
): Array<string> | true =>
  sources.includes(true) ||
  sources.flat().filter((name) => typeof name === 'string')
