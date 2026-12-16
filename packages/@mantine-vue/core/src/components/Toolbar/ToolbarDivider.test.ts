import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { getByRole, render } from '@mantine-vue-tests/core'
import { Toolbar } from './Toolbar'

const renderDivider = (props: Record<string, any> = {}, dividerProps: Record<string, any> = {}) =>
  render(() => h(Toolbar, props, () => h(Toolbar.Divider, dividerProps)))

describe('@mantine-vue/core/ToolbarDivider', () => {
  it('renders with correct orientation data attribute from context', () => {
    const { container } = renderDivider()
    expect(
      container.querySelector('.mantine-Toolbar-divider')!.getAttribute('data-orientation'),
    ).toBe('horizontal')
  })

  it('renders vertical orientation when toolbar is vertical', () => {
    const { container } = renderDivider({ orientation: 'vertical' })
    expect(
      container.querySelector('.mantine-Toolbar-divider')!.getAttribute('data-orientation'),
    ).toBe('vertical')
  })

  it('exposes a vertical separator in a horizontal toolbar', () => {
    renderDivider()
    expect(getByRole('separator').getAttribute('aria-orientation')).toBe('vertical')
  })

  it('exposes a horizontal separator in a vertical toolbar', () => {
    renderDivider({ orientation: 'vertical' })
    expect(getByRole('separator').getAttribute('aria-orientation')).toBe('horizontal')
  })

  it('allows overriding aria-orientation', () => {
    renderDivider({}, { 'aria-orientation': 'horizontal' })
    expect(getByRole('separator').getAttribute('aria-orientation')).toBe('horizontal')
  })
})
