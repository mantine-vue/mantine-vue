// @vitest-environment node

import { describe, expect, it } from 'vitest'
import {
  getChangeValue,
  getFirstMarkValue,
  getFloatingValue,
  getLastMarkValue,
  getNextMarkValue,
  getPosition,
  getPrecision,
  getPreviousMarkValue,
  isMarkFilled,
} from './slider-utils'

describe('@mantine-vue/core/Slider/is-mark-filled', () => {
  it('correctly detects filled mark without offset', () => {
    expect(isMarkFilled({ mark: { value: 90 }, value: 100 })).toBe(true)
    expect(isMarkFilled({ mark: { value: 10 }, value: 100 })).toBe(true)
    expect(isMarkFilled({ mark: { value: 0 }, value: 100 })).toBe(true)
    expect(isMarkFilled({ mark: { value: 0 }, value: 0 })).toBe(true)
    expect(isMarkFilled({ mark: { value: 10 }, value: 0 })).toBe(false)
    expect(isMarkFilled({ mark: { value: 90 }, value: 10 })).toBe(false)
  })

  it('correctly detects filled negative mark without offset', () => {
    expect(isMarkFilled({ mark: { value: -10 }, value: 0 })).toBe(true)
    expect(isMarkFilled({ mark: { value: -30 }, value: -20 })).toBe(true)
  })

  it('correctly detects filled negative mark with offset', () => {
    expect(isMarkFilled({ mark: { value: -10 }, value: 0 })).toBe(true)
    expect(isMarkFilled({ mark: { value: -30 }, value: -20 })).toBe(true)
  })

  it('correctly detects filled mark with offset', () => {
    expect(isMarkFilled({ mark: { value: 0 }, offset: -10, value: 90 })).toBe(true)
    expect(isMarkFilled({ mark: { value: -10 }, offset: -20, value: 90 })).toBe(true)
  })

  it('correctly detects filled mark with inverted slider', () => {
    expect(isMarkFilled({ mark: { value: 10 }, value: 90, inverted: true })).toBe(false)
    expect(isMarkFilled({ mark: { value: 90 }, value: 80, inverted: true })).toBe(true)
  })
  it('correctly detects filled mark with offset and inverted slider', () => {
    expect(isMarkFilled({ mark: { value: 10 }, offset: 10, value: 90, inverted: true })).toBe(true)
    expect(isMarkFilled({ mark: { value: 100 }, offset: 30, value: 90, inverted: true })).toBe(true)
    expect(isMarkFilled({ mark: { value: 40 }, offset: 10, value: 90, inverted: true })).toBe(false)
  })
})

describe('@mantine-vue/core/Slider/get-change-value', () => {
  it('returns correct change value', () => {
    expect(getChangeValue({ value: 20, containerWidth: 200, min: 0, max: 100, step: 1 })).toBe(10)
    expect(getChangeValue({ value: 20, containerWidth: 800, min: 0, max: 100, step: 1 })).toBe(3)
    expect(getChangeValue({ value: 123, containerWidth: 800, min: 0, max: 100, step: 10 })).toBe(20)
    expect(getChangeValue({ value: 574, containerWidth: 800, min: 0, max: 100, step: 40 })).toBe(80)
  })

  it('rounds according to passed precision', () => {
    expect(getChangeValue({ value: 30, containerWidth: 100, min: 0, max: 1, step: 0.1 })).not.toBe(
      0.3,
    )
    expect(
      getChangeValue({ value: 30, containerWidth: 100, min: 0, max: 1, step: 0.1, precision: 1 }),
    ).toBe(0.3)
  })
})

describe('@mantine-vue/core/Slider/get-floating-value', () => {
  it('returns floating value with given precision', () => {
    expect(getFloatingValue(0.123456, 2)).toBe(0.12)
    expect(getFloatingValue(0.123456, 4)).toBe(0.1235)
    expect(getFloatingValue(0.123456, 6)).toBe(0.123456)
    expect(getFloatingValue(1.123456, 0)).toBe(1)
  })
})

describe('@mantine-vue/core/Slider/get-position', () => {
  it('returns correct position value', () => {
    expect(getPosition({ value: 40, min: 0, max: 100 })).toBe(40)
    expect(getPosition({ value: 820, min: 100, max: 1000 })).toBe(80)
  })

  it('clamps values to min and max', () => {
    expect(getPosition({ value: 20, min: 100, max: 400 })).toBe(0)
    expect(getPosition({ value: 500, min: 100, max: 400 })).toBe(100)
  })
})

describe('@mantine-vue/core/Slider/get-precision', () => {
  it('returns correct precision based on given step value', () => {
    expect(getPrecision(0.1)).toBe(1)
    expect(getPrecision(0.01)).toBe(2)
    expect(getPrecision(0.001)).toBe(3)
    expect(getPrecision(1)).toBe(0)
    expect(getPrecision(10)).toBe(0)
    expect(getPrecision(NaN)).toBe(0)
    expect(getPrecision(1e-7, 1.5e-5, 0.25)).toBe(7)
    expect(getPrecision(1, Infinity, 1.05)).toBe(2)
  })
})

describe('@mantine-vue/core/Slider/get-step-mark-value', () => {
  it('returns first mark value', () => {
    expect(getFirstMarkValue([{ value: 1 }, { value: 2 }])).toBe(1)
    expect(getFirstMarkValue([{ value: 1 }])).toBe(1)
    expect(getFirstMarkValue([])).toBe(0)
  })

  it('returns last mark value', () => {
    expect(getLastMarkValue([{ value: 1 }, { value: 2 }])).toBe(2)
    expect(getLastMarkValue([{ value: 1 }])).toBe(1)
    expect(getLastMarkValue([])).toBe(100)
  })

  it('returns next mark value', () => {
    expect(getNextMarkValue(1, [{ value: 1 }, { value: 2 }])).toBe(2)
    expect(getNextMarkValue(1, [{ value: 2 }, { value: 3 }])).toBe(2)
    expect(getNextMarkValue(1, [{ value: 0 }, { value: 2 }])).toBe(2)
    expect(getNextMarkValue(1, [{ value: 0 }, { value: 1 }])).toBe(1)
    expect(getNextMarkValue(1, [{ value: 1 }])).toBe(1)
    expect(getNextMarkValue(1, [])).toBe(1)
  })

  it('returns previous mark value', () => {
    expect(getPreviousMarkValue(1, [{ value: 1 }, { value: 2 }])).toBe(1)
    expect(getPreviousMarkValue(1, [{ value: 2 }, { value: 3 }])).toBe(1)
    expect(getPreviousMarkValue(1, [{ value: 0 }, { value: 2 }])).toBe(0)
    expect(getPreviousMarkValue(1, [{ value: 0 }, { value: 1 }])).toBe(0)
    expect(getPreviousMarkValue(1, [{ value: 1 }])).toBe(1)
    expect(getPreviousMarkValue(1, [])).toBe(1)
  })
})
