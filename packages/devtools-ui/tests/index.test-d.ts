import { describe, expectTypeOf, it } from 'vitest'
import type { TanStackDevtoolsTheme } from '../src'
import type { CopiedCopier } from '../src/components/icons'

describe('CopiedCopier', () => {
  it('keeps theme required', () => {
    expectTypeOf<Parameters<typeof CopiedCopier>[0]>().toEqualTypeOf<{
      theme: TanStackDevtoolsTheme
    }>()
  })
})
