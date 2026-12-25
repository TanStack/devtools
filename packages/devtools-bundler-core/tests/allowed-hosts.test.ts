import { describe, expect, it } from 'vitest'
import { getNamedOrigins, mergeAllowedHosts } from '../src/allowed-hosts'

describe('mergeAllowedHosts', () => {
  it('should combine names and ignore missing settings', () => {
    expect(
      mergeAllowedHosts(['a.test'], undefined, false, 'b.test'),
    ).toStrictEqual(['a.test', 'b.test'])
  })

  it('should return true if a source allows every host', () => {
    expect(mergeAllowedHosts(['a.test'], true)).toBe(true)
  })
})

describe('getNamedOrigins', () => {
  const isAllowed = (origin: string, ...names: Array<string>) =>
    getNamedOrigins(names, true).some((pattern) => pattern.test(origin))

  it('should return nothing unless a source allows every host', () => {
    expect(getNamedOrigins(['a.test'], undefined, false)).toStrictEqual([])
    expect(getNamedOrigins(true, undefined)).toStrictEqual([])
  })

  it.each([
    'https://a.test',
    'http://a.test:3000',
    'https://a.test.',
    'https://b.test',
    'https://x.y.b.test',
    'https://xn--bcher-kva.test',
    'http://[fd00::1]:3000',
  ])('should allow the named origin %s', (origin) => {
    expect(
      isAllowed(origin, 'A.test', '.b.test', 'bücher.test.', 'fd00::1'),
    ).toBe(true)
  })

  it.each([
    'https://other.example',
    'https://sub.a.test',
    'https://a-test',
    'https://nota.test',
    'https://notb.test',
    'https://a.test.other.example',
    'https://other.example/.b.test',
    'https://other.example?.b.test',
    'https://other.example#.b.test',
    'https://other.example:1.b.test',
    'null',
  ])('should not allow the origin %s', (origin) => {
    expect(isAllowed(origin, 'a.test', '.b.test')).toBe(false)
  })

  it.each(['fd00::1', 'FD00:0::1', '[fd00::1]', '[FD00:0::1]'])(
    'should allow the IPv6 address %s',
    (name) => {
      expect(isAllowed('http://[fd00::1]:3000', name)).toBe(true)
      expect(isAllowed('http://[fd00::2]:3000', name)).toBe(false)
    },
  )

  it.each([
    '',
    '.',
    '..',
    'a b',
    'https://other.example',
    'x@other.example',
    'other.example/path',
    'other.example?query',
    'other.example#hash',
    'other.example\\path',
    '.other.example/path',
  ])('should allow nothing for the invalid name %o', (name) => {
    expect(isAllowed('https://other.example', name)).toBe(false)
    expect(isAllowed('https://', name)).toBe(false)
  })
})
