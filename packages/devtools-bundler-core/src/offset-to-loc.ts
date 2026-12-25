/**
 * A position in source code.
 */
export interface Loc {
  /**
   * The 1-based line number.
   */
  line: number
  /**
   * The 0-based column offset, counted in UTF-16 code units.
   */
  column: number
}

/**
 * Pre-computes line start offsets for fast conversion from an offset to a line and column.
 *
 * Build: O(n) single pass over the source string.
 * Lookup: O(log n) binary search.
 * @param source - The code that the offsets refer to. Only `\n` starts a new line.
 * @returns A function that maps a string offset, as used by `oxc-parser` nodes, to its {@link Loc}.
 */
export function createLocMapper(source: string): (offset: number) => Loc {
  const lineStarts: Array<number> = [0]
  for (let i = 0; i < source.length; i++) {
    if (source.charCodeAt(i) === 10 /* \n */) {
      lineStarts.push(i + 1)
    }
  }

  return (offset: number): Loc => {
    let lo = 0
    let hi = lineStarts.length - 1
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1
      if (lineStarts[mid]! <= offset) {
        lo = mid
      } else {
        hi = mid - 1
      }
    }
    return {
      line: lo + 1,
      column: offset - lineStarts[lo]!,
    }
  }
}
