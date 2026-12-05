import { describe, expectTypeOf, it } from 'vitest'
import { Select } from '../src'

describe('Select', () => {
  it('should infer the value type from the options', () => {
    Select({
      options: [
        { value: 'light', label: 'Light' },
        { value: 'dark', label: 'Dark' },
      ],
      onChange: (value) => {
        expectTypeOf(value).toEqualTypeOf<'light' | 'dark'>()
      },
    })
  })

  it('should infer number values from the options', () => {
    Select({
      options: [{ value: 1, label: 'One' }],
      onChange: (value) => {
        expectTypeOf(value).toEqualTypeOf<1>()
      },
    })
  })

  it('should reject a value that is not one of the options', () => {
    Select({
      options: [{ value: 'light', label: 'Light' }],
      // @ts-expect-error value must be one of the option values
      value: 'dark',
    })
  })
})
