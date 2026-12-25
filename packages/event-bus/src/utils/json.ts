/**
 * Serializes data to JSON like `JSON.stringify`, but supports `bigint` values, which would otherwise
 * throw. Each one is written as `{ "__type": "bigint", "value": "<digits>" }`.
 * @param data - The data to serialize.
 * @returns The JSON string, to be read back with {@link parseWithBigInt}.
 */
export function stringifyWithBigInt(data: any): string {
  return JSON.stringify(data, (_key, value) => {
    if (typeof value === 'bigint') {
      return {
        __type: 'bigint',
        value: value.toString(),
      }
    }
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
