import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { render, tests } from '@mantine-vue-tests/core'
import { Container } from './index'

const defaultProps = {}

function withProvider(component: any, props: Record<string, any> = {}, children?: any) {
  return render(() => h(component, props, children)).wrapper
}

describe('@mantine-vue/core/Container', () => {
  tests.itSupportsSystemProps({
    component: Container,
    props: defaultProps,
    varsResolver: true,
    children: true,
    displayName: 'Container',
    stylesApiSelectors: ['root'],
  })

  it('assigns data-strategy attribute based on strategy prop', async () => {
    const { container, rerender } = render(() => h(Container, { strategy: 'block' }))
    const root = () => container.querySelector('.mantine-Container-root')!
    expect(root().getAttribute('data-strategy')).toBe('block')

    await rerender(() => h(Container, { strategy: 'grid' }))
    expect(root().getAttribute('data-strategy')).toBe('grid')
  })

  it('assigns data-fluid attribute when fluid is true', async () => {
    const { container, rerender } = render(() => h(Container, { fluid: true }))
    const root = () => container.querySelector('.mantine-Container-root')!
    expect(root().getAttribute('data-fluid')).toBe('true')

    await rerender(() => h(Container, { fluid: false }))
    expect(root().hasAttribute('data-fluid')).toBe(false)
  })

  it('resolves Container size and strategy modifiers', () => {
    const wrapper = withProvider(Container, { size: 'lg', strategy: 'grid', fluid: true }, () =>
      h('div', 'Content'),
    )
    const node = wrapper.find('.mantine-Container-root')

    expect(node.attributes('data-strategy')).toBe('grid')
    expect(node.attributes('data-fluid')).toBe('true')
    expect(node.attributes('style')).toBeUndefined()
  })
})
