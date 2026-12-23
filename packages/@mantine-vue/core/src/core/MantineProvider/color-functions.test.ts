// @vitest-environment node

import { describe, expect, it } from 'vitest'
import { darken, rgba, toRgba } from './color-functions'

describe('@mantine-vue/core/color-functions', () => {
  it('preserves zero alpha of hsla colors', () => {
    expect(rgba('hsla(0, 100%, 50%, 0)', 0)).toBe('rgba(255, 0, 0, 0)')
  })

  it('parses four-digit hex colors', () => {
    expect(toRgba('#abcd')).toEqual({ r: 170, g: 187, b: 204, a: 221 / 255 })
  })

  it('darkens decimal hsl colors and preserves percentage alpha', () => {
    expect(darken('hsl(210, 50.5%, 40%)', 0.1)).toBe('rgba(45, 92, 139, 1)')
    expect(darken('rgba(255, 0, 0, 50%)', 0.1)).toBe('rgba(230, 0, 0, 0.5)')
  })

  it('parses space-separated rgb strings', () => {
    expect(toRgba('rgb(240 62 62)')).toStrictEqual({ r: 240, g: 62, b: 62, a: 1 })
    expect(toRgba('rgb(240 62 62 / 0.8)')).toStrictEqual({ r: 240, g: 62, b: 62, a: 0.8 })
    expect(toRgba('rgba(112 72 232/.2)')).toStrictEqual({ r: 112, g: 72, b: 232, a: 0.2 })
    expect(toRgba('rgba( 214 , 51 , 108 )')).toStrictEqual({ r: 214, g: 51, b: 108, a: 1 })
  })

  it('handles mixed whitespace around color channels and alpha', () => {
    const green = { r: 0, g: 255, b: 0, a: 1 }
    expect(toRgba('rgb(0\t \n255  0 \t/ \n100%)')).toStrictEqual(green)
    expect(toRgba('hsl(120, 100%, 50% \t\n)')).toStrictEqual(green)
    expect(toRgba('hsla(120, 100%, 50% \t, 100% \n)')).toStrictEqual(green)
    expect(toRgba('hsla(120, 100%, 50% \t, )')).toStrictEqual({ r: 0, g: 0, b: 0, a: 1 })
  })

  it('parses long whitespace runs quickly', () => {
    const start = performance.now()
    toRgba(`rgb(${' '.repeat(50000)}1${' '.repeat(50000)})`)
    toRgba(`hsl(${' '.repeat(50000)}x`)
    expect(performance.now() - start).toBeLessThan(1000)
  })

  it('normalizes hsl hue to a full turn', () => {
    expect(toRgba('hsl(480, 100%, 50%)')).toStrictEqual({ r: 0, g: 255, b: 0, a: 1 })
    expect(toRgba('hsl(-240, 100%, 50%)')).toStrictEqual({ r: 0, g: 255, b: 0, a: 1 })
    expect(toRgba('hsl(720, 100%, 50%)')).toStrictEqual({ r: 255, g: 0, b: 0, a: 1 })
  })

  it('parses decimal hsl channels', () => {
    expect(toRgba('hsl(30.5, 100%, 50%)')).toStrictEqual({ r: 255, g: 130, b: 0, a: 1 })
    expect(toRgba('hsl(210, 50.5%, 40%)')).toStrictEqual({ r: 50, g: 102, b: 154, a: 1 })
    expect(toRgba('hsla(0, 0%, 50.5%, .25)')).toStrictEqual({ r: 129, g: 129, b: 129, a: 0.25 })
    expect(toRgba('hsl(.5, 100%, 50%)')).toStrictEqual({ r: 255, g: 2, b: 0, a: 1 })
  })

  it.each(['50%', '50.5%', '0%'])('parses percentage alpha %s', (alpha) => {
    const expected = { r: 255, g: 0, b: 0, a: Number.parseFloat(alpha) / 100 }
    expect(toRgba(`rgba(255, 0, 0, ${alpha})`)).toStrictEqual(expected)
    expect(toRgba(`rgb(255 0 0 / ${alpha})`)).toStrictEqual(expected)
    expect(toRgba(`hsla(0, 100%, 50%, ${alpha})`)).toStrictEqual(expected)
  })

  it('converts percentage rgb channels to the 0-255 range', () => {
    expect(toRgba('rgb(100%, 0%, 50%)')).toStrictEqual({ r: 255, g: 0, b: 127.5, a: 1 })
    expect(toRgba('rgb(100% 0% 50% / 50%)')).toStrictEqual({ r: 255, g: 0, b: 127.5, a: 0.5 })
  })
})
