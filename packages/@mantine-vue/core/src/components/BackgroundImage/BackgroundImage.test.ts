import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { render, tests } from '@mantine-vue-tests/core'
import { BackgroundImage } from './index'

const defaultProps = {
  src: 'test.png',
}

function withProvider(component: any, props: Record<string, any> = {}, children?: any) {
  return render(() => h(component, props, children)).wrapper
}

describe('@mantine-vue/core/BackgroundImage', () => {
  tests.itSupportsSystemProps({
    component: BackgroundImage,
    props: defaultProps,
    varsResolver: true,
    polymorphic: true,
    children: true,
    displayName: 'BackgroundImage',
    stylesApiSelectors: ['root'],
  })

  it('renders BackgroundImage with background style and radius variable', () => {
    const wrapper = withProvider(BackgroundImage, { src: '/hero.png', radius: 'lg' }, () => 'Hero')
    const node = wrapper.find('.mantine-BackgroundImage-root')

    expect(node.text()).toBe('Hero')
    expect(node.attributes('style')).toContain('--bi-radius: var(--mantine-radius-lg)')
    expect(node.attributes('style')).toContain('background-image: url("/hero.png")')
  })
})
