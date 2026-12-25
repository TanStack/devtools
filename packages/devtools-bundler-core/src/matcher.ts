import picomatch from 'picomatch'

/**
 * Checks whether a string matches at least one pattern.
 * @param patterns - Glob strings, matched with `picomatch`, or regular expressions.
 * @param str - The file path or element name to check.
 * @returns `true` if a pattern matches, and `false` if there are no patterns.
 */
export const matcher = (
  patterns: Array<string | RegExp>,
  str: string,
): boolean => {
  if (patterns.length === 0) {
    return false
  }
  const matchers = patterns.map((pattern) => {
    if (typeof pattern === 'string') {
      return picomatch(pattern)
    } else {
      return (s: string) => pattern.test(s)
    }
  })

  return matchers.some((isMatch) => isMatch(str))
}
