// @vitest-environment node

import { describe, expect, it } from 'vitest'
import { getArrowMergeDropdownStyles, getArrowPositionStyles } from './get-arrow-position-styles'

const base = {
  arrowSize: 7,
  arrowOffset: 5,
  arrowRadius: 0,
  arrowX: 10,
  arrowY: 10,
  dir: 'ltr' as const,
}

describe('@mantine-vue/core/getArrowPositionStyles', () => {
  it('returns merge styles for an aligned position', () => {
    const styles: Record<string, any> = getArrowPositionStyles({
      ...base,
      position: 'bottom-start',
      arrowPosition: 'merge',
    })

    // Style values are px strings
    expect(styles.width).toBe('7px')
    expect(styles.clipPath).toBeDefined()
  })

  it('falls back to a regular centered arrow when merge has no aligned placement', () => {
    const styles: Record<string, any> = getArrowPositionStyles({
      ...base,
      position: 'top',
      arrowPosition: 'merge',
    })

    // Style values are px strings
    expect(styles.width).toBe('7px')
    expect(styles.height).toBe('7px')
    expect(styles.transform).toBe('rotate(45deg)')
    expect(styles.clipPath).toBeDefined()
  })

  describe('Vue-specific behavior', () => {
    it('calculates centered and merged arrow styles', () => {
      const centered = getArrowPositionStyles({
        position: 'top',
        arrowSize: 7,
        arrowOffset: 5,
        arrowRadius: 0,
        arrowPosition: 'center',
        arrowX: 10,
        arrowY: 10,
        dir: 'ltr',
      })
      const merged = getArrowPositionStyles({
        position: 'bottom-start',
        arrowSize: 7,
        arrowOffset: 5,
        arrowRadius: 0,
        arrowPosition: 'merge',
        arrowX: 10,
        arrowY: 10,
        dir: 'ltr',
      })
      expect(centered.transform).toBe('rotate(45deg)')
      expect(centered.bottom).toBe('-3.5px')
      expect(merged.clipPath).toBeDefined()
      expect(merged.top).toBe('-7px')
      expect(merged.left).toBe('0px')
      expect(getArrowMergeDropdownStyles({ position: 'bottom-start', dir: 'ltr' })).toEqual({
        borderTopLeftRadius: 0,
      })
    })

    it.each([
      ['top', { bottom: '-3.5px', left: '10px' }],
      ['top-start', { bottom: '-3.5px', left: '5px' }],
      ['top-end', { bottom: '-3.5px', right: '5px' }],
      ['bottom', { top: '-3.5px', left: '10px' }],
      ['bottom-start', { top: '-3.5px', left: '5px' }],
      ['bottom-end', { top: '-3.5px', right: '5px' }],
      ['left', { right: '-3.5px', top: '10px' }],
      ['left-start', { right: '-3.5px', top: '5px' }],
      ['left-end', { right: '-3.5px', bottom: '5px' }],
      ['right', { left: '-3.5px', top: '10px' }],
      ['right-start', { left: '-3.5px', top: '5px' }],
      ['right-end', { left: '-3.5px', bottom: '5px' }],
    ] as const)('positions the arrow for %s placement', (position, expectedStyles) => {
      const styles = getArrowPositionStyles({ ...base, position, arrowPosition: 'side' })

      expect(styles).toMatchObject(expectedStyles)
    })
  })
})
