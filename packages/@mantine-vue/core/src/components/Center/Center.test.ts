import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { render, tests } from '@mantine-vue-tests/core'
import { Center } from './index'

const defaultSlots = { default: () => h('div') }

function withProvider(component: any, props: Record<string, any> = {}, children?: any) {
  return render(() => h(component, props, children)).wrapper
}

describe('@mantine-vue/core/Center', () => {
  tests.itSupportsSystemProps({
    component: Center,
    slots: defaultSlots,
    polymorphic: true,
    children: true,
    displayName: 'Center',
    stylesApiSelectors: ['root'],
  })

  it('renders Center with inline modifier', () => {
    const wrapper = withProvider(Center, { inline: true }, () => 'Centered')
    const node = wrapper.find('.mantine-Center-root')

    expect(node.exists()).toBe(true)
    expect(node.attributes('data-inline')).toBe('true')
    expect(node.text()).toBe('Centered')
  })
})
