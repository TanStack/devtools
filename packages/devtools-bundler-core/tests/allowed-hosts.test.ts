import { describe, expect, it } from 'vitest'
import { mergeAllowedHosts } from '../src/allowed-hosts'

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
