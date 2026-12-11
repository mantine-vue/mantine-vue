import { describe, expect, it } from 'vitest'
import {
  camelToKebabCase,
  deepMerge,
  em,
  filterProps,
  getBreakpointValue,
  getSortedBreakpoints,
  getSpacing,
  isNumberLike,
  rem,
} from '../index'

describe('@mantine-vue/utils', () => {
  it('deep merges plain objects without mutating inputs', () => {
    const target = { a: 1, nested: { a: 1, b: 2 } }
    const source = { nested: { b: 3, c: 4 } }

    expect(deepMerge(target, source)).toEqual({ a: 1, nested: { a: 1, b: 3, c: 4 } })
    expect(target.nested.b).toBe(2)
  })

  it('converts Mantine unit helpers', () => {
    expect(rem(16)).toBe('calc(1rem * var(--mantine-scale))')
    expect(rem('32px')).toBe('calc(2rem * var(--mantine-scale))')
    expect(getBreakpointValue('48em')).toBe(768)
  })

  it('converts numeric strings the same way as numbers', () => {
    expect(rem('3')).toBe(rem(3))
    expect(rem('3px')).toBe(rem(3))
    expect(rem('3')).toBe('calc(0.1875rem * var(--mantine-scale))')
    expect(rem('-8')).toBe('calc(-0.5rem * var(--mantine-scale))')
    expect(em('16')).toBe('1em')
    expect(em('32px')).toBe('2em')
  })

  it('converts zero and multi-value strings', () => {
    expect(rem(0)).toBe('0rem')
    expect(rem('0')).toBe('0rem')
    expect(rem('')).toBe('')
    expect(rem('4 8')).toBe(
      'calc(0.25rem * var(--mantine-scale)) calc(0.5rem * var(--mantine-scale))',
    )
    expect(rem('16px,32px')).toBe(
      'calc(1rem * var(--mantine-scale)),calc(2rem * var(--mantine-scale))',
    )
  })

  it('leaves values that are not plain numbers unchanged', () => {
    expect(rem('2rem')).toBe('2rem')
    expect(rem('50%')).toBe('50%')
    expect(rem('auto')).toBe('auto')
    expect(rem('calc(100% - 10px)')).toBe('calc(100% - 10px)')
    expect(rem('clamp(1rem, 2vw, 3rem)')).toBe('clamp(1rem, 2vw, 3rem)')
    expect(rem('var(--x, 10px)')).toBe('var(--x, 10px)')
  })

  it('resolves numeric-string spacing like numbers', () => {
    expect(getSpacing('3')).toBe(getSpacing(3))
    expect(getSpacing('md')).toBe('var(--mantine-spacing-md)')
  })

  it('filters undefined props and converts class names', () => {
    expect(filterProps({ a: 1, b: undefined })).toEqual({ a: 1 })
    expect(camelToKebabCase('dataMantineColorScheme')).toBe('data-mantine-color-scheme')
  })

  it('sorts breakpoints by pixel value', () => {
    expect(getSortedBreakpoints({ md: '62em', xs: '36em' }).map((item) => item.breakpoint)).toEqual(
      ['xs', 'md'],
    )
  })

  it('treats leading decimal values as CSS sizes', () => {
    expect(isNumberLike('.5')).toBe(true)
    expect(isNumberLike('-.5rem')).toBe(true)
    expect(isNumberLike('1.')).toBe(false)
  })
})
