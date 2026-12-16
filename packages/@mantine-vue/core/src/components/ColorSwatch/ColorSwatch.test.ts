import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { render, tests } from '@mantine-vue-tests/core'
import { ColorSwatch } from './index'

const defaultProps = {
  color: '#000',
  withShadow: true,
}

function withProvider(component: any, props: Record<string, any> = {}, children?: any) {
  return render(() => h(component, props, children)).wrapper
}

describe('@mantine-vue/core/ColorSwatch', () => {
  tests.itSupportsSystemProps({
    component: ColorSwatch,
    props: defaultProps,
    slots: { default: () => '$$' },
    varsResolver: true,
    polymorphic: true,
    children: true,
    displayName: 'ColorSwatch',
    stylesApiSelectors: [
      'root',
      'alphaOverlay',
      'childrenOverlay',
      'colorOverlay',
      'shadowOverlay',
    ],
  })

  it('renders shadow overlay only when withShadow is true', async () => {
    const { container, rerender } = render(() =>
      h(ColorSwatch, { ...defaultProps, withShadow: false }),
    )
    expect(container.querySelector('.mantine-ColorSwatch-shadowOverlay')).toBeNull()

    await rerender(() => h(ColorSwatch, { ...defaultProps, withShadow: true }))
    expect(container.querySelector('.mantine-ColorSwatch-shadowOverlay')).not.toBeNull()
  })

  it('renders ColorSwatch overlays and variables', () => {
    const wrapper = withProvider(ColorSwatch, { color: 'rgba(0, 0, 0, 0.5)', size: 32 }, () =>
      h('span', { id: 'check' }, 'ok'),
    )
    const node = wrapper.find('.mantine-ColorSwatch-root')

    expect(node.attributes('style')).toContain('--cs-size: calc(2rem * var(--mantine-scale))')
    expect(wrapper.findAll('span').length).toBe(5)
    expect(wrapper.find('#check').text()).toBe('ok')
  })
})
