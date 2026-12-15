import { describe, it } from 'vitest'
import { JsonTree } from '../src/components/tree'

const value = {
  user: { profile: { name: 'TanStack' } },
  tags: ['devtools'],
}

describe('JsonTree', () => {
  it('checks expansion paths and callback types', () => {
    JsonTree({
      value,
      expandPaths: ['user.profile'],
      onEdit(path, next) {
        const segment: string | number | undefined = path[0]
        void segment
        // @ts-expect-error edit values must be narrowed first
        next.trim()
      },
    })
    // @ts-expect-error primitive values cannot expand
    JsonTree({ value, expandPaths: ['user.profile.name'] })
    // @ts-expect-error unknown path
    JsonTree({ value, expandPaths: ['missing'] })
  })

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
