import { describe, expect, it } from 'vitest'
import { parseWithBigInt, stringifyWithBigInt } from '../../src/utils/json'

describe('json utils', () => {
  describe('stringifyWithBigInt', () => {
    it('should handle regular JSON data', () => {
      const data = { name: 'test', count: 42, nested: { value: true } }
      const result = stringifyWithBigInt(data)
      expect(result).toBe(JSON.stringify(data))
    })

    it('should convert BigInt to object with marker', () => {
      const data = { id: BigInt(9007199254740991) }
      const result = stringifyWithBigInt(data)
      const parsed = JSON.parse(result)
      expect(parsed.id).toStrictEqual({
        __type: 'bigint',
        value: '9007199254740991',
      })
    })

    it('should handle nested BigInt values', () => {
      const data = {
        user: { id: BigInt(123), balance: BigInt(456789) },
        timestamp: BigInt(1234567890),
      }
      const result = stringifyWithBigInt(data)
      const parsed = JSON.parse(result)
      expect(parsed.user.id).toStrictEqual({ __type: 'bigint', value: '123' })
      expect(parsed.user.balance).toStrictEqual({
        __type: 'bigint',
        value: '456789',
      })
      expect(parsed.timestamp).toStrictEqual({
        __type: 'bigint',
        value: '1234567890',
      })
    })

    it('should handle arrays with BigInt', () => {
      const data = [BigInt(1), BigInt(2), BigInt(3)]
      const result = stringifyWithBigInt(data)
      const parsed = JSON.parse(result)
      expect(parsed).toStrictEqual([
        { __type: 'bigint', value: '1' },
        { __type: 'bigint', value: '2' },
        { __type: 'bigint', value: '3' },
      ])
    })

    it('should handle mixed types with BigInt', () => {
      const data = {
        string: 'text',
        number: 42,
        bigint: BigInt(999),
        boolean: true,
        null: null,
        array: [1, BigInt(2), 'three'],
      }
      const result = stringifyWithBigInt(data)
      const parsed = JSON.parse(result)
      expect(parsed.bigint).toStrictEqual({ __type: 'bigint', value: '999' })
      expect(parsed.array[1]).toStrictEqual({ __type: 'bigint', value: '2' })
    })

    it('should write a reference to an enclosing object as [Circular]', () => {
      const data: Record<string, unknown> = { name: 'root' }
      data.self = data
      expect(JSON.parse(stringifyWithBigInt(data))).toStrictEqual({
        name: 'root',
        self: '[Circular]',
      })
    })

    it('should handle a cycle through nested objects and arrays', () => {
      const child: Record<string, unknown> = { id: BigInt(1) }
      const data = { children: [child] }
      child.parent = data
      expect(JSON.parse(stringifyWithBigInt(data))).toStrictEqual({
        children: [
          { id: { __type: 'bigint', value: '1' }, parent: '[Circular]' },
        ],
      })
    })

    it('should serialize an object shared by siblings in full each time', () => {
      const shared = { value: 1 }
      const data = { a: shared, b: shared, list: [shared, shared] }
      expect(stringifyWithBigInt(data)).toBe(JSON.stringify(data))
    })
  })

  describe('parseWithBigInt', () => {
    it('should handle regular JSON data', () => {
      const json = JSON.stringify({ name: 'test', count: 42 })
      const result = parseWithBigInt(json)
      expect(result).toStrictEqual({ name: 'test', count: 42 })
    })

    it('should restore BigInt from marker object', () => {
      const json = JSON.stringify({ id: { __type: 'bigint', value: '123' } })
      const result = parseWithBigInt(json)
      expect(result.id).toBe(BigInt(123))
      expect(result.id).toBeTypeOf('bigint')
    })

    it('should handle nested BigInt restoration', () => {
      const json = JSON.stringify({
        user: {
          id: { __type: 'bigint', value: '9007199254740991' },
          balance: { __type: 'bigint', value: '456789' },
        },
        timestamp: { __type: 'bigint', value: '1234567890' },
      })
      const result = parseWithBigInt(json)
      expect(result.user.id).toBe(BigInt(9007199254740991))
      expect(result.user.balance).toBe(BigInt(456789))
      expect(result.timestamp).toBe(BigInt(1234567890))
    })

    it('should handle arrays with BigInt restoration', () => {
      const json = JSON.stringify([
        { __type: 'bigint', value: '1' },
        { __type: 'bigint', value: '2' },
        { __type: 'bigint', value: '3' },
      ])
      const result = parseWithBigInt(json)
      expect(result).toStrictEqual([BigInt(1), BigInt(2), BigInt(3)])
    })

    it('should not convert objects that look like BigInt markers but are not', () => {
      const json = JSON.stringify({
        fake: { __type: 'bigint', value: 123 }, // value is not a string
        real: { __type: 'bigint', value: '456' },
      })
      const result = parseWithBigInt(json)
      expect(result.fake).toStrictEqual({ __type: 'bigint', value: 123 })
      expect(result.real).toBe(BigInt(456))
    })
  })

  describe('round-trip', () => {
    it('should correctly round-trip BigInt values', () => {
      const original = {
        id: BigInt(9007199254740991),
        nested: {
          value: BigInt(123456789),
        },
        array: [BigInt(1), BigInt(2)],
      }
      const stringified = stringifyWithBigInt(original)
      const parsed = parseWithBigInt(stringified)
      expect(parsed.id).toBe(original.id)
      expect(parsed.nested.value).toBe(original.nested.value)
      expect(parsed.array[0]).toBe(original.array[0])
      expect(parsed.array[1]).toBe(original.array[1])
    })

    it('should handle very large BigInt values', () => {
      const original = {
        huge: BigInt('123456789012345678901234567890'),
      }
      const stringified = stringifyWithBigInt(original)
      const parsed = parseWithBigInt(stringified)
      expect(parsed.huge).toBe(original.huge)
    })
  })
})
