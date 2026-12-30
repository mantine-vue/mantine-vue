import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { render, tests } from '@mantine-vue-tests/core'
import { RollingNumber } from './RollingNumber'

const defaultProps = {
  value: 123,
  prefix: '$',
}

describe('@mantine-vue/core/RollingNumber', () => {
  tests.itSupportsSystemProps({
    component: RollingNumber,
    props: defaultProps,
    varsResolver: true,
    children: false,
    displayName: 'RollingNumber',
    stylesApiSelectors: ['root', 'copyValue', 'digit', 'digitColumn', 'char'],
  })

  it('renders digits for the given value', () => {
    const { container } = render(() => h(RollingNumber, { value: 42 }))
    const digits = container.querySelectorAll('.mantine-RollingNumber-digit')
    expect(digits).toHaveLength(2)
  })

  it('renders prefix', () => {
    const { container } = render(() => h(RollingNumber, { value: 5, prefix: '$ ' }))
    const chars = container.querySelectorAll('.mantine-RollingNumber-char')
    const charTexts = Array.from(chars).map((el) => el.textContent)
    expect(charTexts).toContain('$')
    expect(charTexts).toContain(' ')
  })

  it('renders suffix', () => {
    const { container } = render(() => h(RollingNumber, { value: 5, suffix: '%' }))
    const chars = container.querySelectorAll('.mantine-RollingNumber-char')
    const charTexts = Array.from(chars).map((el) => el.textContent)
    expect(charTexts).toContain('%')
  })

  it('renders thousand separators', () => {
    const { container } = render(() => h(RollingNumber, { value: 1000, thousandSeparator: true }))
    const chars = container.querySelectorAll('.mantine-RollingNumber-char')
    const charTexts = Array.from(chars).map((el) => el.textContent)
    expect(charTexts).toContain(',')
  })

  it('renders custom thousand separator', () => {
    const { container } = render(() => h(RollingNumber, { value: 1000, thousandSeparator: ' ' }))
    const chars = container.querySelectorAll('.mantine-RollingNumber-char')
    const charTexts = Array.from(chars).map((el) => el.textContent)
    expect(charTexts).toContain(' ')
  })

  it('renders decimal places with decimalScale', () => {
    const { container } = render(() =>
      h(RollingNumber, { value: 1.5, decimalScale: 2, fixedDecimalScale: true }),
    )
    const digits = container.querySelectorAll('.mantine-RollingNumber-digit')
    expect(digits).toHaveLength(3)
  })

  it('renders custom decimal separator', () => {
    const { container } = render(() =>
      h(RollingNumber, {
        value: 1.5,
        decimalSeparator: ',',
        decimalScale: 1,
        fixedDecimalScale: true,
      }),
    )
    const chars = container.querySelectorAll('.mantine-RollingNumber-char')
    const charTexts = Array.from(chars).map((el) => el.textContent)
    expect(charTexts).toContain(',')
  })

  it('sets data-tabular-numbers attribute by default', () => {
    const { container } = render(() => h(RollingNumber, { value: 1 }))
    expect(
      container.querySelector('.mantine-RollingNumber-root')!.hasAttribute('data-tabular-numbers'),
    ).toBe(true)
  })

  it('does not set data-tabular-numbers when tabularNumbers is false', () => {
    const { container } = render(() => h(RollingNumber, { value: 1, tabularNumbers: false }))
    expect(
      container.querySelector('.mantine-RollingNumber-root')!.hasAttribute('data-tabular-numbers'),
    ).toBe(false)
  })

  it('sets role="img" on root element by default', () => {
    const { container } = render(() => h(RollingNumber, { value: 42 }))
    expect(container.querySelector('.mantine-RollingNumber-root')!.getAttribute('role')).toBe('img')
  })

  it('sets role="status" on root element when withLiveRegion is true', () => {
    const { container } = render(() => h(RollingNumber, { value: 42, withLiveRegion: true }))
    expect(container.querySelector('.mantine-RollingNumber-root')!.getAttribute('role')).toBe(
      'status',
    )
  })

  it('sets aria-label with formatted value', () => {
    const { container } = render(() => h(RollingNumber, { value: 42, prefix: '$ ' }))
    expect(container.querySelector('.mantine-RollingNumber-root')!.getAttribute('aria-label')).toBe(
      '$ 42',
    )
  })

  it('supports animationDuration CSS variable', () => {
    const { container } = render(() => h(RollingNumber, { value: 1, animationDuration: 1000 }))
    expect(
      (
        container.querySelector('.mantine-RollingNumber-root') as HTMLElement
      ).style.getPropertyValue('--rn-duration'),
    ).toBe('1000ms')
  })

  it('supports timingFunction CSS variable', () => {
    const { container } = render(() => h(RollingNumber, { value: 1, timingFunction: 'linear' }))
    expect(
      (
        container.querySelector('.mantine-RollingNumber-root') as HTMLElement
      ).style.getPropertyValue('--rn-timing-function'),
    ).toBe('linear')
  })

  it('sets the resting offset of each column in digit steps', () => {
    const { container } = render(() => h(RollingNumber, { value: 35 }))
    const columns = container.querySelectorAll<HTMLElement>('.mantine-RollingNumber-digitColumn')
    expect(columns[0].style.getPropertyValue('--rn-digit-offset')).toBe('-3')
    expect(columns[1].style.getPropertyValue('--rn-digit-offset')).toBe('-5')
    expect(columns[0].style.transform).toBe('')
    expect(columns[1].style.transform).toBe('')
  })

  it('renders a 12-cell wraparound strip in each column', () => {
    const { container } = render(() => h(RollingNumber, { value: 5 }))
    const column = container.querySelector('.mantine-RollingNumber-digitColumn')
    expect(column!.children).toHaveLength(12)
    const cells = Array.from(column!.children).map((c) => c.textContent)
    expect(cells).toEqual(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '1'])
  })

  it('uses the wraparound cell when a digit rolls forward through 9 → 0', async () => {
    const { container, rerender } = render(() => h(RollingNumber, { value: 9 }))
    await rerender(() => h(RollingNumber, { value: 9 }))
    await rerender(() => h(RollingNumber, { value: 10 }))
    const columns = container.querySelectorAll('.mantine-RollingNumber-digitColumn')
    const onesColumn = columns[columns.length - 1] as HTMLElement
    expect(onesColumn.style.getPropertyValue('--rn-roll-from')).toBe('-9')
    expect(onesColumn.style.getPropertyValue('--rn-roll-to')).toBe('-10')
    expect(onesColumn.style.getPropertyValue('--rn-digit-offset')).toBe('0')
  })

  it('does not use the wraparound cell on a normal forward step', async () => {
    const { container, rerender } = render(() => h(RollingNumber, { value: 3 }))
    await rerender(() => h(RollingNumber, { value: 3 }))
    await rerender(() => h(RollingNumber, { value: 5 }))
    const onesColumn = container.querySelector('.mantine-RollingNumber-digitColumn') as HTMLElement
    expect(onesColumn.style.getPropertyValue('--rn-roll-from')).toBe('2')
    expect(onesColumn.style.getPropertyValue('--rn-roll-to')).toBe('0')
    expect(onesColumn.style.getPropertyValue('--rn-digit-offset')).toBe('-5')
  })

  it('does not wrap when value direction is down', async () => {
    const { container, rerender } = render(() => h(RollingNumber, { value: 10 }))
    await rerender(() => h(RollingNumber, { value: 10 }))
    await rerender(() => h(RollingNumber, { value: 9 }))
    const columns = container.querySelectorAll('.mantine-RollingNumber-digitColumn')
    const onesColumn = columns[columns.length - 1] as HTMLElement
    expect(onesColumn.style.getPropertyValue('--rn-roll-from')).toBe('9')
    expect(onesColumn.style.getPropertyValue('--rn-roll-to')).toBe('0')
    expect(onesColumn.style.getPropertyValue('--rn-digit-offset')).toBe('-9')
  })

  it('handles negative values', () => {
    const { container } = render(() => h(RollingNumber, { value: -42 }))
    const chars = container.querySelectorAll('.mantine-RollingNumber-char')
    const charTexts = Array.from(chars).map((el) => el.textContent)
    expect(charTexts).toContain('-')
  })

  it('right-aligns integer digits for stable transitions', () => {
    const { container } = render(() => h(RollingNumber, { value: 99 }))
    const digitsBefore = container.querySelectorAll('.mantine-RollingNumber-digit')
    expect(digitsBefore).toHaveLength(2)
    expect(Array.from(digitsBefore).every((d) => !d.hasAttribute('data-empty'))).toBe(true)
  })

  it('marks leading digit as empty on the first render after shrinking (1000 → 999)', async () => {
    const { container, rerender } = render(() => h(RollingNumber, { value: 999 }))
    await rerender(() => h(RollingNumber, { value: 1000 }))
    await rerender(() => h(RollingNumber, { value: 999 }))
    const digits = container.querySelectorAll('.mantine-RollingNumber-digit')
    expect(digits).toHaveLength(4)
    expect(digits[0]!.hasAttribute('data-empty')).toBe(true)
  })

  it('renders the formatted value in a single selectable node for copying', () => {
    const { container } = render(() =>
      h(RollingNumber, { value: 1234.56, thousandSeparator: true, prefix: '$ ', suffix: ' USD' }),
    )
    expect(container.querySelector('.mantine-RollingNumber-copyValue')?.textContent).toBe(
      '$ 1,234.56 USD',
    )
  })

  it('keeps the copy value in sync with the current value', async () => {
    const { container, rerender } = render(() =>
      h(RollingNumber, { value: 1000, thousandSeparator: true }),
    )
    await rerender(() => h(RollingNumber, { value: 999, thousandSeparator: true }))
    expect(container.querySelector('.mantine-RollingNumber-copyValue')?.textContent).toBe('999')
  })

  it('renders a copy value that matches the accessible label exactly', () => {
    const { container } = render(() =>
      h(RollingNumber, {
        value: 1234.5,
        thousandSeparator: '  ',
        prefix: '  $  ',
        suffix: '  USD  ',
        decimalScale: 2,
        fixedDecimalScale: true,
      }),
    )
    const root = container.querySelector('.mantine-RollingNumber-root')
    expect(container.querySelector('.mantine-RollingNumber-copyValue')?.textContent).toBe(
      root?.getAttribute('aria-label'),
    )
  })

  it('hides the copy value from assistive technology', () => {
    const { container } = render(() => h(RollingNumber, { value: 42 }))
    expect(
      container.querySelector('.mantine-RollingNumber-copyValue')!.getAttribute('aria-hidden'),
    ).toBe('true')
  })

  it('hides animated digits and chars from assistive technology', () => {
    const { container } = render(() => h(RollingNumber, { value: 42, prefix: '$ ' }))
    const animated = container.querySelectorAll(
      '.mantine-RollingNumber-digit, .mantine-RollingNumber-char',
    )
    expect(animated.length).toBeGreaterThan(0)
    animated.forEach((el) => expect(el!.getAttribute('aria-hidden')).toBe('true'))
  })

  it('includes aria-label with thousand separators', () => {
    const { container } = render(() =>
      h(RollingNumber, { value: 1000000, thousandSeparator: true, prefix: '$ ', suffix: ' USD' }),
    )
    expect(container.querySelector('.mantine-RollingNumber-root')!.getAttribute('aria-label')).toBe(
      '$ 1,000,000 USD',
    )
  })
})
