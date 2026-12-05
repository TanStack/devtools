import { describe, expectTypeOf, it } from 'vitest'
import { CopiedCopier } from '../src/components/icons'
import type { TanStackDevtoolsTheme } from '../src'

describe('CopiedCopier', () => {
  it('keeps theme required', () => {
    expectTypeOf<Parameters<typeof CopiedCopier>[0]>().toEqualTypeOf<{
      theme: TanStackDevtoolsTheme
    }>()
  })
})
