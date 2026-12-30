import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { render, tests } from '@mantine-vue-tests/core'
import { DEFAULT_THEME } from '../../../core'
import { RadioIndicator } from './RadioIndicator'

const defaultProps = {}

const indicator = (container: Element) =>
  container.querySelector('.mantine-RadioIndicator-indicator') as HTMLElement

describe('@mantine-vue/core/RadioIndicator', () => {
  tests.itSupportsSystemProps({
    component: RadioIndicator,
    props: defaultProps,
    varsResolver: true,
    displayName: 'RadioIndicator',
    stylesApiSelectors: ['indicator', 'icon'],
  })

  it('sets data-checked attribute based on checked prop', async () => {
    const { rerender, container } = render(() => h(RadioIndicator, { checked: true }))
    expect(indicator(container).getAttribute('data-checked')).toBe('true')

    await rerender(() => h(RadioIndicator, { checked: false }))
    expect(indicator(container).hasAttribute('data-checked')).toBe(false)
  })

  it('sets data-disabled attribute based on disabled prop', async () => {
    const { rerender, container } = render(() => h(RadioIndicator, { disabled: true }))
    expect(indicator(container).getAttribute('data-disabled')).toBe('true')

    await rerender(() => h(RadioIndicator, { disabled: false }))
    expect(indicator(container).hasAttribute('data-disabled')).toBe(false)
  })

  it('always renders icon element', async () => {
    const { container, rerender } = render(() => h(RadioIndicator, { checked: true }))
    expect(container.querySelector('.mantine-RadioIndicator-icon')).not.toBe(null)

    await rerender(() => h(RadioIndicator, { checked: false }))
    expect(container.querySelector('.mantine-RadioIndicator-icon')).not.toBe(null)
  })

  it('applies disabled state visually', () => {
    const { container } = render(() => h(RadioIndicator, { checked: true, disabled: true }))
    expect(indicator(container).getAttribute('data-checked')).toBe('true')
    expect(indicator(container).getAttribute('data-disabled')).toBe('true')
  })

  it('resolves light variant colors for theme colors', () => {
    const { container } = render(() => h(RadioIndicator, { variant: 'light', color: 'blue' }))
    const root = indicator(container)
    expect(root.getAttribute('data-variant')).toBe('light')
    expect(root.style.getPropertyValue('--radio-bg')).toBe('var(--mantine-color-blue-light)')
    expect(root.style.getPropertyValue('--radio-color')).toBe(
      'var(--mantine-color-blue-light-color)',
    )
    expect(root.style.getPropertyValue('--radio-icon-color')).toBe(
      'var(--mantine-color-blue-light-color)',
    )
  })

  it('resolves light variant colors for css colors', () => {
    const { container } = render(() => h(RadioIndicator, { variant: 'light', color: '#e64980' }))
    const root = indicator(container)
    const background = root.style.getPropertyValue('--radio-bg')
    expect(background).toContain('rgba(')
    expect(background).not.toBe(root.style.getPropertyValue('--radio-icon-color'))
    expect(root.style.getPropertyValue('--radio-icon-color')).toBe('#e64980')
  })

  it('resolves light variant colors for theme colors with shade', () => {
    const { container } = render(() => h(RadioIndicator, { variant: 'light', color: 'grape.7' }))
    const root = indicator(container)
    const background = root.style.getPropertyValue('--radio-bg')
    expect(background).not.toBe('grape')
    expect(background).toBe(DEFAULT_THEME.colors.grape[7])
    expect(root.style.getPropertyValue('--radio-icon-color')).toBe(
      'var(--mantine-color-grape-light-color)',
    )
  })

  it('prefers iconColor over light variant icon color', () => {
    const { container } = render(() =>
      h(RadioIndicator, { variant: 'light', color: '#e64980', iconColor: 'red' }),
    )
    expect(indicator(container).style.getPropertyValue('--radio-icon-color')).toBe(
      'var(--mantine-color-red-filled)',
    )
  })

  it('sets data-radio-dot only for the default icon', () => {
    const { container } = render(() => [
      h(RadioIndicator),
      h(RadioIndicator, { icon: () => h('i') } as any),
      h(RadioIndicator, null, { icon: () => h('i') }),
    ])
    const dots = Array.from(container.querySelectorAll('.mantine-RadioIndicator-indicator')).map(
      (node) => node.hasAttribute('data-radio-dot'),
    )
    expect(dots).toEqual([true, false, false])
  })

  it('scales icon padding with numeric size', () => {
    const { container } = render(() => h(RadioIndicator, { size: 40 }))
    expect(indicator(container).style.getPropertyValue('--radio-icon-padding')).toContain('* 0.3)')
  })
})
