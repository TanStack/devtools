/**
 * Parses a JSON string without throwing. The result is not checked against the given type.
 * @template T - The type the caller expects the value to have.
 * @param json - The string to parse.
 * @returns The parsed value, or `undefined` if the string is `null`, empty or not valid JSON.
 */
export const tryParseJson = <T>(json: string | null): T | undefined => {
  if (!json) return undefined
  try {
    return JSON.parse(json)
  } catch (_e) {
    return undefined
  }
}

/**
 * Converts the first character of a string to upper case and leaves the rest as it is.
 * @param value - The string to change. An empty string is returned as is.
 * @returns The changed string.
 */
export const uppercaseFirstLetter = (value: string) =>
  value.charAt(0).toUpperCase() + value.slice(1)

/**
 * Lists every order the items of an array can be in. The number of results grows as a factorial, so
 * this is only for short arrays, such as the modifiers of a hotkey.
 * @template T - The type of the items.
 * @param arr - The items to reorder. Restored to its original order before this returns.
 * @returns One array per permutation, or an empty array if there are no items.
 */
export const getAllPermutations = <T extends any>(arr: Array<T>) => {
  const res: Array<Array<T>> = []

  /**
   * Adds every order of the items from `start` on, with the items before it left in place.
   * @param start - The index of the first item to reorder.
   */
  function permutate(start: number) {
    if (start === arr.length - 1) {
      res.push([...arr])
      return
    }
    for (let i = start; i < arr.length; i++) {
      ;[arr[start], arr[i]] = [arr[i]!, arr[start]!]
      permutate(start + 1)
      ;[arr[start], arr[i]] = [arr[i]!, arr[start]]
    }
  }
  permutate(0)

  return res
}
