import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { render, tests } from '@mantine-vue-tests/core'
import { AspectRatio } from './index'

const defaultProps = {}

function withProvider(component: any, props: Record<string, any> = {}, children?: any) {
  return render(() => h(component, props, children)).wrapper
}

describe('@mantine-vue/core/AspectRatio', () => {
  tests.itSupportsSystemProps({
    component: AspectRatio,
    props: defaultProps,
    varsResolver: true,
    children: true,
    displayName: 'AspectRatio',
    stylesApiSelectors: ['root'],
  })

  it('resolves AspectRatio CSS variable', () => {
    const wrapper = withProvider(AspectRatio, { ratio: 16 / 9 }, () => h('img'))
    const node = wrapper.find('.mantine-AspectRatio-root')

    expect(node.attributes('style')).toContain('--ar-ratio: 1.7777777777777777')
    expect(node.find('img').exists()).toBe(true)
  })
})
