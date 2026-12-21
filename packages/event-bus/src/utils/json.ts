/**
 * Serializes data to JSON like `JSON.stringify`, but supports `bigint` values, which would otherwise
 * throw. Each one is written as `{ "__type": "bigint", "value": "<digits>" }`.
 * A reference back to an enclosing object is written as `"[Circular]"` instead of throwing.
 * @param data - The data to serialize.
 * @returns The JSON string, to be read back with {@link parseWithBigInt}.
 */
export function stringifyWithBigInt(data: any): string {
  // The objects on the path from the root to the value being serialized: a value
  // that is already on it is a cycle, which JSON.stringify would throw on.
  const ancestors: Array<unknown> = []
  return JSON.stringify(data, function (this: unknown, _key, value) {
    if (typeof value === 'bigint') {
      return {
        __type: 'bigint',
        value: value.toString(),
      }
    }
    if (typeof value !== 'object' || value === null) {
      return value
    }
    while (ancestors.length > 0 && ancestors.at(-1) !== this) {
      ancestors.pop()
    }
    if (ancestors.includes(value)) {
      return '[Circular]'
    }
    ancestors.push(value)
    return value
  })
}

/**
 * Parses JSON written by {@link stringifyWithBigInt}, turning its markers back into `bigint` values.
 * Any object with `__type: 'bigint'` and a string `value` is treated as a marker.
 * @param json - The JSON string to parse.
 * @returns The parsed data.
 * @throws {SyntaxError} If `json` is not valid JSON, or the `value` of a marker is not an integer.
 */
export function parseWithBigInt(json: string): any {
  return JSON.parse(json, (_key, value) => {
    if (
      value &&
      typeof value === 'object' &&
      value.__type === 'bigint' &&
      typeof value.value === 'string'
    ) {
      return BigInt(value.value)
    }
    return value
  })
}
