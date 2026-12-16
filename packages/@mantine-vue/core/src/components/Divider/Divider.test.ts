import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { render, tests } from '@mantine-vue-tests/core'
import { Divider } from './index'

const defaultProps = {
  label: 'test-label',
}

function withProvider(component: any, props: Record<string, any> = {}, slots?: any) {
  return render(() => h(component, props, slots)).wrapper
}

describe('@mantine-vue/core/Divider', () => {
  tests.itSupportsSystemProps({
    component: Divider,
    props: defaultProps,
    varsResolver: true,
    displayName: 'Divider',
    stylesApiSelectors: ['root', 'label'],
  })

  it('sets data-orientation attribute based on orientation prop', async () => {
    const { rerender, container } = render(() => h(Divider, { orientation: 'horizontal' }))
    expect(container.querySelector('.mantine-Divider-root')!.getAttribute('data-orientation')).toBe(
      'horizontal',
    )

    await rerender(() => h(Divider, { orientation: 'vertical' }))
    expect(container.querySelector('.mantine-Divider-root')!.getAttribute('data-orientation')).toBe(
      'vertical',
    )
  })

  it('sets aria-orientation attribute based on orientation prop', async () => {
    const { rerender, container } = render(() => h(Divider))
    expect(container.querySelector('.mantine-Divider-root')!.getAttribute('aria-orientation')).toBe(
      'horizontal',
    )

    await rerender(() => h(Divider, { orientation: 'vertical' }))
    expect(container.querySelector('.mantine-Divider-root')!.getAttribute('aria-orientation')).toBe(
      'vertical',
    )
  })

  it('sets data-position on label element based on labelPosition prop', () => {
    const { container } = render(() => h(Divider, { label: 'test-label', labelPosition: 'left' }))
    expect(container.querySelector('.mantine-Divider-label')!.getAttribute('data-position')).toBe(
      'left',
    )
  })

  it('sets data-with-label attribute when label is present', async () => {
    const { container, rerender } = render(() => h(Divider, { label: 'test-label' }))
    expect(container.querySelector('.mantine-Divider-root')!.hasAttribute('data-with-label')).toBe(
      true,
    )

    await rerender(() => h(Divider))
    expect(container.querySelector('.mantine-Divider-root')!.hasAttribute('data-with-label')).toBe(
      false,
    )
  })

  it('renders Divider with color, variant, size and label', () => {
    const wrapper = withProvider(Divider, {
      color: 'red.6',
      variant: 'dashed',
      size: 'sm',
      label: 'Section',
      labelPosition: 'left',
    })
    const root = wrapper.find('.mantine-Divider-root')
    const label = wrapper.find('.mantine-Divider-label')

    expect(root.attributes('role')).toBe('separator')
    expect(root.attributes('data-orientation')).toBe('horizontal')
    expect(root.attributes('data-with-label')).toBe('true')
    expect(root.attributes('style')).toContain('--divider-border-style: dashed')
    expect(root.attributes('style')).toContain('--divider-size: var(--divider-size-sm)')
    expect(root.attributes('style')).toContain('--divider-color: var(--mantine-color-red-6)')
    expect(label.attributes('data-position')).toBe('left')
    expect(label.text()).toBe('Section')
  })

  it('Divider: label named slot and default slot both work', () => {
    const named = withProvider(
      Divider,
      {},
      {
        label: () => h('span', { class: 'slot-label' }, 'Or'),
      },
    )
    expect(named.find('.slot-label').exists()).toBe(true)

    const def = withProvider(Divider, {}, { default: () => 'Section' })
    expect(def.text()).toContain('Section')
  })
})
