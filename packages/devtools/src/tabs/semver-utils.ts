/**
 * Simple semver utilities for version comparison.
 * Handles the basic semver format `major.minor.patch`.
 */

interface ParsedVersion {
  major: number
  minor: number
  patch: number
  raw: string
}

/**
 * Parses a version into numbers. One leading `v`, `^` or `~` is dropped, and so are prerelease and
 * build suffixes. A missing patch counts as `0`.
 * @param version - The version or simple range, for example `^5.1.0`.
 * @returns The parsed version, or `null` if it is empty, has no minor part, or has a part that does
 * not start with a number, as in `>=5.0.0` or `5.x`.
 */
export function parseVersion(version: string): ParsedVersion | null {
  if (!version) return null

  // Remove leading 'v', '^', '~', and any prerelease/build metadata
  const cleanVersion = version
    .replace(/^[v^~]/, '')
    .split('-')[0]
    ?.split('+')[0]

  if (!cleanVersion) return null

  const parts = cleanVersion.split('.')

  if (parts.length < 2) return null

  const major = parseInt(parts[0] ?? '0', 10)
  const minor = parseInt(parts[1] ?? '0', 10)
  const patch = parseInt(parts[2] ?? '0', 10)

  if (isNaN(major) || isNaN(minor) || isNaN(patch)) {
    return null
  }

  return {
    major,
    minor,
    patch,
    raw: version,
  }
}

/**
 * Compares two versions by major, then minor, then patch.
 * @param v1 - The version to compare.
 * @param v2 - The version to compare it with.
 * @returns A negative number if `v1` is lower, `0` if they are equal, or a positive number if `v1`
 * is higher.
 */
export function compareVersions(v1: ParsedVersion, v2: ParsedVersion): number {
  if (v1.major !== v2.major) return v1.major - v2.major
  if (v1.minor !== v2.minor) return v1.minor - v2.minor
  return v1.patch - v2.patch
}

/**
 * Checks whether a version is at least the minimum.
 * @param currentVersion - The version to check, usually as written in `package.json`.
 * @param minVersion - The lowest version that is accepted.
 * @returns `true` if the version is high enough, or if either version cannot be parsed.
 */
export function satisfiesMinVersion(
  currentVersion: string,
  minVersion: string,
): boolean {
  const current = parseVersion(currentVersion)
  const min = parseVersion(minVersion)

  if (!current || !min) return true // If we can't parse, assume it's OK

  return compareVersions(current, min) >= 0
}

/**
 * Checks whether a version is at most the maximum.
 * @param currentVersion - The version to check, usually as written in `package.json`.
 * @param maxVersion - The highest version that is accepted.
 * @returns `true` if the version is low enough, or if either version cannot be parsed.
 */
export function satisfiesMaxVersion(
  currentVersion: string,
  maxVersion: string,
): boolean {
  const current = parseVersion(currentVersion)
  const max = parseVersion(maxVersion)

  if (!current || !max) return true

  return compareVersions(current, max) <= 0
}

/**
 * Checks a version against an optional minimum and maximum, both inclusive.
 * @param currentVersion - The version to check, usually as written in `package.json`.
 * @param minVersion - The lowest version that is accepted. Leave it out for no lower limit.
 * @param maxVersion - The highest version that is accepted. Leave it out for no upper limit.
 * @returns Whether the version is accepted and, if not, a `reason` to show to the user. Versions
 * that cannot be parsed are accepted.
 */
export function satisfiesVersionRange(
  currentVersion: string,
  minVersion?: string,
  maxVersion?: string,
): { satisfied: boolean; reason?: string } {
  if (!minVersion && !maxVersion) {
    return { satisfied: true }
  }

  if (minVersion && !satisfiesMinVersion(currentVersion, minVersion)) {
    return {
      satisfied: false,
      reason: `Requires v${minVersion} or higher (current: v${currentVersion})`,
    }
  }

  if (maxVersion && !satisfiesMaxVersion(currentVersion, maxVersion)) {
    return {
      satisfied: false,
      reason: `Requires v${maxVersion} or lower (current: v${currentVersion})`,
    }
  }

  return { satisfied: true }
}
