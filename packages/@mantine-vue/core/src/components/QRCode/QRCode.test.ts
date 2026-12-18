import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { render, tests } from '@mantine-vue-tests/core'
import { encodeQR } from './encode-qr'
import { QRCode } from './index'

describe('@mantine-vue/core/QRCode', () => {
  tests.itSupportsSystemProps({
    component: QRCode,
    props: { value: 'https://mantine.dev' },
    slots: { logo: () => h('span', 'logo') },
    varsResolver: true,
    size: false,
    displayName: 'QRCode',
    stylesApiSelectors: ['root', 'svg', 'logo'],
  })

  it('renders an accessible svg with a non-empty path', () => {
    const { container } = render(h(QRCode, { value: 'https://mantine.dev' }))
    const svg = container.querySelector('svg')!
    expect(svg.getAttribute('role')).toBe('img')
    expect(svg.getAttribute('aria-label')).toBe('https://mantine.dev')
    expect(svg.querySelector('path')!.getAttribute('d')!.length).toBeGreaterThan(0)
  })

  it('renders the logo overlay only when the logo slot is set', async () => {
    const { container, rerender } = render(() => h(QRCode, { value: 'test' }))
    expect(container.querySelector('.mantine-QRCode-logo')).toBeNull()

    await rerender(() => h(QRCode, { value: 'test' }, { logo: () => h('span', 'logo') }))
    expect(container.querySelector('.mantine-QRCode-logo')).not.toBeNull()
  })

  it('includes the quiet zone (margin) in the svg viewBox', () => {
    const { matrix } = encodeQR('test')
    const { container } = render(h(QRCode, { value: 'test', margin: 4 }))
    expect(container.querySelector('svg')!.getAttribute('viewBox')).toBe(
      `0 0 ${matrix.length + 8} ${matrix.length + 8}`,
    )
  })

  it('normalizes margin to a finite integer >= 0', () => {
    const { size } = encodeQR('test')
    const getViewBox = (margin: number) =>
      render(h(QRCode, { value: 'test', margin }))
        .container.querySelector('svg')!
        .getAttribute('viewBox')

    expect(getViewBox(-3)).toBe(`0 0 ${size} ${size}`)
    expect(getViewBox(2.7)).toBe(`0 0 ${size + 4} ${size + 4}`)
    expect(getViewBox(NaN)).toBe(`0 0 ${size + 8} ${size + 8}`)
  })

  it('renders an empty code instead of throwing when the value exceeds the capacity', () => {
    const { container } = render(h(QRCode, { value: 'a'.repeat(3000) }))
    expect(container.querySelector('.mantine-QRCode-root')).not.toBeNull()

    const svg = container.querySelector('svg')!
    expect(svg.getAttribute('viewBox')).toBe('0 0 8 8')
    expect(svg.getAttribute('role')).toBe('img')
    expect(svg.getAttribute('aria-label')).toBe('a'.repeat(3000))
    expect(svg.querySelector('path')).toBeNull()
  })

  it('renders a value with a lone surrogate (sliced emoji)', () => {
    const { container } = render(h(QRCode, { value: 'hi 🚀'.slice(0, 4) }))
    expect(container.querySelector('path')!.getAttribute('d')!.length).toBeGreaterThan(0)
  })

  it('forwards aria-label and aria-labelledby attributes to the svg', () => {
    const { container } = render(
      h(QRCode, {
        value: 'https://mantine.dev',
        'aria-label': 'Link to mantine.dev',
        'aria-labelledby': 't',
      }),
    )
    const root = container.querySelector('.mantine-QRCode-root')!
    const svg = container.querySelector('svg')!
    expect(svg.getAttribute('aria-label')).toBe('Link to mantine.dev')
    expect(svg.getAttribute('aria-labelledby')).toBe('t')
    expect(root.hasAttribute('aria-label')).toBe(false)
    expect(root.hasAttribute('aria-labelledby')).toBe(false)
  })
})

describe('@mantine-vue/core/encodeQR', () => {
  it('returns a square matrix with a matching size', () => {
    const { matrix, size } = encodeQR('https://mantine.dev')
    expect(matrix).toHaveLength(size)
    expect(matrix.every((row) => row.length === size)).toBe(true)
  })

  it('produces a larger matrix for higher error correction levels', () => {
    const low = encodeQR('https://mantine.dev', { errorCorrectionLevel: 'L' })
    const high = encodeQR('https://mantine.dev', { errorCorrectionLevel: 'H' })
    expect(high.size).toBeGreaterThanOrEqual(low.size)
  })

  it('encodes HELLO WORLD into the expected version 1 matrix structure', () => {
    const { matrix, size } = encodeQR('HELLO WORLD')
    expect(size).toBe(21)

    const finderOrigins = [
      [0, 0],
      [0, size - 7],
      [size - 7, 0],
    ]
    for (const [top, left] of finderOrigins) {
      for (let y = 0; y < 7; y += 1) {
        for (let x = 0; x < 7; x += 1) {
          const ring = Math.max(Math.abs(x - 3), Math.abs(y - 3))
          expect(matrix[top + y][left + x]).toBe(ring !== 2)
        }
      }
    }

    for (let i = 8; i < size - 8; i += 1) {
      expect(matrix[6][i]).toBe(i % 2 === 0)
      expect(matrix[i][6]).toBe(i % 2 === 0)
    }

    expect(matrix[size - 8][8]).toBe(true)
    expect(matrix[8].slice(0, 6)).toEqual([true, false, true, false, true, false])
  })

  it('throws a RangeError when the value exceeds the capacity', () => {
    expect(() => encodeQR('a'.repeat(3000))).toThrow(RangeError)
    expect(() => encodeQR('a'.repeat(1300), { errorCorrectionLevel: 'H' })).toThrow(RangeError)
    expect(() => encodeQR('a'.repeat(1273), { errorCorrectionLevel: 'H' })).not.toThrow()
  })

  it('replaces lone surrogates instead of throwing', () => {
    const { matrix, size } = encodeQR('hi 🚀'.slice(0, 4))
    expect(matrix).toHaveLength(size)
    expect(encodeQR('hi �').matrix).toEqual(matrix)
  })
})
