import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { render, tests } from '@mantine-vue-tests/core'
import { Flex } from './index'

function withProvider(component: any, props: Record<string, any> = {}, children?: any) {
  return render(() => h(component, props, children)).wrapper
}

function flexStyle(props: Record<string, any>) {
  const { container } = render(() => h(Flex, props))
  return (container.querySelector('.mantine-Flex-root') as HTMLElement).style
}

describe('@mantine-vue/core/Flex', () => {
  tests.itSupportsSystemProps({
    component: Flex,
    props: {},
    children: true,
    displayName: 'Flex',
    stylesApiSelectors: ['root'],
  })

  it('supports gap style prop', () => {
    expect(flexStyle({ gap: '2em' }).gap).toBe('2em')
  })

  it('supports rowGap style prop', () => {
    expect(flexStyle({ rowGap: '2em' }).rowGap).toBe('2em')
  })

  it('supports columnGap style prop', () => {
    expect(flexStyle({ columnGap: '2em' }).columnGap).toBe('2em')
  })

  it('supports align style prop', () => {
    expect(flexStyle({ align: 'center' }).alignItems).toBe('center')
  })

  it('supports justify style prop', () => {
    expect(flexStyle({ justify: 'center' }).justifyContent).toBe('center')
  })

  it('supports wrap style prop', () => {
    expect(flexStyle({ wrap: 'wrap' }).flexWrap).toBe('wrap')
  })

  it('supports direction style prop', () => {
    expect(flexStyle({ direction: 'column' }).flexDirection).toBe('column')
  })

  it('resolves Flex style props and responsive inline styles', () => {
    const wrapper = withProvider(Flex, {
      gap: 'md',
      align: 'center',
      direction: { base: 'column', sm: 'row' },
    })

    const node = wrapper.find('.mantine-Flex-root')
    expect(node.attributes('style')).toContain('gap: var(--mantine-spacing-md)')
    expect(node.attributes('style')).toContain('align-items: center')
    expect(wrapper.html()).toContain('@media (min-width: 48em)')
  })
})
