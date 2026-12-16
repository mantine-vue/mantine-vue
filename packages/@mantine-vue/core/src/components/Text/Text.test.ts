import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { render, tests } from '@mantine-vue-tests/core'
import { Text } from './Text'

const defaultProps = {}

describe('@mantine-vue/core/Text', () => {
  tests.itSupportsSystemProps({
    component: Text,
    props: defaultProps,
    varsResolver: true,
    polymorphic: true,
    children: true,
    displayName: 'Text',
    stylesApiSelectors: ['root'],
  })

  const root = (container: Element) => container.querySelector('.mantine-Text-root')!

  it('sets data-truncate attribute based on truncate prop', async () => {
    const { container, rerender } = render(() => h(Text, { truncate: 'start' }))
    expect(root(container).getAttribute('data-truncate')).toBe('start')

    await rerender(() => h(Text, { truncate: 'end' }))
    expect(root(container).getAttribute('data-truncate')).toBe('end')

    await rerender(() => h(Text, { truncate: true }))
    expect(root(container).getAttribute('data-truncate')).toBe('end')

    await rerender(() => h(Text))
    expect(root(container).hasAttribute('data-truncate')).toBe(false)
  })

  it('sets data-variant attribute based on variant prop', async () => {
    const { container, rerender } = render(() => h(Text, { variant: 'text' }))
    expect(root(container).getAttribute('data-variant')).toBe('text')

    await rerender(() => h(Text, { variant: 'gradient' }))
    expect(root(container).getAttribute('data-variant')).toBe('gradient')
  })

  it('sets data-inline attribute based on inline prop', async () => {
    const { container, rerender } = render(() => h(Text, { inline: true }))
    expect(root(container).hasAttribute('data-inline')).toBe(true)

    await rerender(() => h(Text))
    expect(root(container).hasAttribute('data-inline')).toBe(false)
  })

  it('sets data-inherit attribute based on inherit prop', async () => {
    const { container, rerender } = render(() => h(Text, { inherit: true }))
    expect(root(container).hasAttribute('data-inherit')).toBe(true)

    await rerender(() => h(Text, { inherit: false }))
    expect(root(container).hasAttribute('data-inherit')).toBe(false)
  })

  it('sets data-line-clamp attribute based on lineClamp prop', async () => {
    const { container, rerender } = render(() => h(Text, { lineClamp: 3 }))
    expect(root(container).hasAttribute('data-line-clamp')).toBe(true)

    await rerender(() => h(Text))
    expect(root(container).hasAttribute('data-line-clamp')).toBe(false)
  })

  it('changes root element to span if span prop is set', () => {
    const { container } = render(() => h(Text, { span: true }))
    expect(root(container).nodeName.toLowerCase()).toBe('span')
  })
})
