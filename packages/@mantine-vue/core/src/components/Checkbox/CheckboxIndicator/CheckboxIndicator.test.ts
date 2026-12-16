import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { render, tests } from '@mantine-vue-tests/core'
import { DEFAULT_THEME } from '../../../core'
import { CheckboxIndicator } from './CheckboxIndicator'

const defaultProps = {}

const indicator = (container: HTMLElement) =>
  container.querySelector('.mantine-CheckboxIndicator-indicator') as HTMLElement

describe('@mantine-vue/core/CheckboxIndicator', () => {
  tests.itSupportsSystemProps({
    component: CheckboxIndicator,
    props: defaultProps,
    varsResolver: true,
    displayName: 'CheckboxIndicator',
    stylesApiSelectors: ['indicator', 'icon'],
  })

  it('resolves light variant colors for theme colors', () => {
    const { container } = render(() => h(CheckboxIndicator, { variant: 'light', color: 'blue' }))
    const root = indicator(container)
    expect(root.getAttribute('data-variant')).toBe('light')
    expect(root.style.getPropertyValue('--checkbox-bg')).toBe('var(--mantine-color-blue-light)')
    expect(root.style.getPropertyValue('--checkbox-color')).toBe(
      'var(--mantine-color-blue-light-color)',
    )
    expect(root.style.getPropertyValue('--checkbox-icon-color')).toBe(
      'var(--mantine-color-blue-light-color)',
    )
  })

  it('resolves light variant colors for css colors', () => {
    const { container } = render(() => h(CheckboxIndicator, { variant: 'light', color: '#e64980' }))
    const root = indicator(container)
    const background = root.style.getPropertyValue('--checkbox-bg')
    expect(background).toContain('rgba(')
    expect(background).not.toBe(root.style.getPropertyValue('--checkbox-icon-color'))
    expect(root.style.getPropertyValue('--checkbox-icon-color')).toBe('#e64980')
  })

  it('resolves light variant colors for theme colors with shade', () => {
    const { container } = render(() => h(CheckboxIndicator, { variant: 'light', color: 'grape.7' }))
    const root = indicator(container)
    const background = root.style.getPropertyValue('--checkbox-bg')
    expect(background).not.toBe('grape')
    expect(background).toBe(DEFAULT_THEME.colors.grape[7])
    expect(root.style.getPropertyValue('--checkbox-icon-color')).toBe(
      'var(--mantine-color-grape-light-color)',
    )
  })

  it('prefers iconColor over light variant icon color', () => {
    const { container } = render(() =>
      h(CheckboxIndicator, { variant: 'light', color: '#e64980', iconColor: 'red' }),
    )
    expect(indicator(container).style.getPropertyValue('--checkbox-icon-color')).toBe(
      'var(--mantine-color-red-filled)',
    )
  })
})
