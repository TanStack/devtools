/**
 * Replaces backslashes with forward slashes, so that Windows paths can be compared.
 *
 * Matches the backslash -> forward-slash half of Vite's `normalizePath`. Vite additionally runs
 * `path.posix.normalize`, which we don't need for these substring checks.
 * @param p - The path to convert.
 * @returns The path with forward slashes only.
 */
export const normalizePath = (p: string): string => p.replace(/\\/g, '/')
