import { describe, expectTypeOf, it } from 'vitest'
import { semanticThemes } from '../src/internal'
import type { SemanticTheme } from '../src/internal'

describe('semantic themes', () => {
  it('retains literal structural token types', () => {
    expectTypeOf(semanticThemes.light.space[1]).toEqualTypeOf<'4px'>()
    expectTypeOf(semanticThemes.light.gap.sectionLarge).toEqualTypeOf<'16px'>()
    expectTypeOf(
      semanticThemes.light.padding.controlBlock,
    ).toEqualTypeOf<'6px'>()
    expectTypeOf(
      semanticThemes.light.type.labelSm.tracking,
    ).toEqualTypeOf<'0.5px'>()
    expectTypeOf(semanticThemes.light.type.bodyMd.weight).toEqualTypeOf<300>()
    expectTypeOf(semanticThemes.light.radius.overlay).toEqualTypeOf<'8px'>()
    expectTypeOf(semanticThemes.light.motion.graceMs).toEqualTypeOf<400>()
    expectTypeOf<SemanticTheme['space']>().toEqualTypeOf<
      Readonly<{ 1: '4px'; 2: '8px'; 3: '12px'; 4: '16px' }>
    >()
    expectTypeOf<SemanticTheme['color']['surface']>().toEqualTypeOf<
      Readonly<{
        app: string
        workspace: string
        subtle: string
        elevated: string
        brand: string
      }>
    >()
  })
})
