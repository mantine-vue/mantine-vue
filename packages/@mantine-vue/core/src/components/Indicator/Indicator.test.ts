import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { getByText, queryAllByText, render, tests } from '@mantine-vue-tests/core'
import { Indicator } from './index'

function withProvider(props: Record<string, any> = {}, children?: any) {
  return render(() => h(Indicator, props, children)).wrapper
}

const indicator = (container: HTMLElement) =>
  container.querySelector('.mantine-Indicator-indicator')!

describe('@mantine-vue/core/Indicator', () => {
  tests.itSupportsSystemProps({
    component: Indicator,
    props: {},
    varsResolver: true,
    children: true,
    displayName: 'Indicator',
    stylesApiSelectors: ['root', 'indicator'],
  })

  it('renders given label', () => {
    render(() => h(Indicator, { label: 'test-label' }))
    expect(getByText('test-label')).toBeTruthy()
  })

  it('does not render indicator if component is disabled', () => {
    render(() => h(Indicator, { label: 'test-label', disabled: true }))
    expect(queryAllByText('test-label')).toHaveLength(0)
  })

  it('applies processing data attribute', () => {
    const { container } = render(() => h(Indicator, { label: 'test', processing: true }))
    expect(indicator(container).hasAttribute('data-processing')).toBe(true)
  })

  it('applies with-border data attribute', () => {
    const { container } = render(() => h(Indicator, { label: 'test', withBorder: true }))
    expect(indicator(container).hasAttribute('data-with-border')).toBe(true)
  })

  it('applies inline data attribute', () => {
    const { container } = render(() => h(Indicator, { label: 'test', inline: true }))
    expect(container.querySelector('.mantine-Indicator-root')!.hasAttribute('data-inline')).toBe(
      true,
    )
  })

  it('formats label with maxValue prop', () => {
    render(() => h(Indicator, { label: 100, maxValue: 99 }))
    expect(getByText('99+')).toBeTruthy()
  })

  it('does not format label when below maxValue', () => {
    render(() => h(Indicator, { label: 50, maxValue: 99 }))
    expect(getByText('50')).toBeTruthy()
  })

  it('does not format non-numeric labels with maxValue', () => {
    render(() => h(Indicator, { label: 'test', maxValue: 99 }))
    expect(getByText('test')).toBeTruthy()
  })

  it('hides indicator when label is 0 and showZero is false', () => {
    render(() => h(Indicator, { label: 0, showZero: false }))
    expect(queryAllByText('0')).toHaveLength(0)
  })

  it('shows indicator when label is 0 and showZero is true (default)', () => {
    render(() => h(Indicator, { label: 0 }))
    expect(getByText('0')).toBeTruthy()
  })

  it('hides indicator when label is "0" string and showZero is false', () => {
    render(() => h(Indicator, { label: '0', showZero: false }))
    expect(queryAllByText('0')).toHaveLength(0)
  })

  it('sets data-with-label on the indicator when label is set', () => {
    const { container } = render(() => h(Indicator, { label: 'Live' }))
    expect(indicator(container).hasAttribute('data-with-label')).toBe(true)
  })

  it('renders formatted label and variable contract', () => {
    const wrapper = withProvider(
      {
        label: 100,
        maxValue: 99,
        color: 'red.6',
        size: 14,
        radius: 'xl',
        position: 'bottom-start',
        offset: 8,
        zIndex: 300,
      },
      () => h('span', 'Target'),
    )
    const root = wrapper.find('.mantine-Indicator-root')
    const indicator = wrapper.find('.mantine-Indicator-indicator')

    expect(indicator.text()).toBe('99+')
    expect(root.text()).toContain('Target')
    expect(root.attributes('style')).toContain('--indicator-color: var(--mantine-color-red-6)')
    expect(root.attributes('style')).toContain(
      '--indicator-size: calc(0.875rem * var(--mantine-scale))',
    )
    expect(root.attributes('style')).toContain('--indicator-radius: var(--mantine-radius-xl)')
    expect(root.attributes('style')).toContain('--indicator-z-index: 300')
    expect(root.attributes('style')).toContain(
      '--indicator-bottom: calc(0.5rem * var(--mantine-scale))',
    )
    expect(root.attributes('style')).toContain(
      '--indicator-left: calc(0.5rem * var(--mantine-scale))',
    )
  })
})
