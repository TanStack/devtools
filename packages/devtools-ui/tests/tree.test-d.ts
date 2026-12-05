import { describe, it } from 'vitest'
import { JsonTree } from '../src'

const value = {
  user: { profile: { name: 'TanStack' } },
  tags: ['devtools'],
}

describe('JsonTree', () => {
  it('should accept collapse paths that exist in the value', () => {
    JsonTree({ value, collapsePaths: ['user', 'user.profile', 'tags'] })
  })

  it('should reject collapse paths that do not exist in the value', () => {
    // @ts-expect-error the path does not exist in the value
    JsonTree({ value, collapsePaths: ['user.settings'] })
  })

  it('should reject collapse paths that point to a primitive', () => {
    // @ts-expect-error a primitive cannot be collapsed
    JsonTree({ value, collapsePaths: ['user.profile.name'] })
  })
})
