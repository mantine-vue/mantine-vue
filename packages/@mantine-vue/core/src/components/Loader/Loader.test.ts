import { describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import { render, tests } from '@mantine-vue-tests/core'
import { defaultLoaders, Loader } from './index'

const customLoader = defineComponent({
  name: 'CustomLoader',
  setup: () => () => h('div', { 'data-custom-loader': true }),
})

function withProvider(component: any, props: Record<string, any> = {}, children?: any) {
  return render(() => h(component, props, children)).wrapper
}

describe('@mantine-vue/core/Loader', () => {
  tests.itSupportsSystemProps({
    component: Loader,
    props: {},
    varsResolver: true,
    children: true,
    displayName: 'Loader',
    stylesApiSelectors: ['root'],
  })

  it('supports custom loaders', () => {
    const { container } = render(() =>
      h(Loader, { type: 'custom', loaders: { ...defaultLoaders, custom: customLoader } }),
    )
    expect(container.querySelector('[data-custom-loader]')).not.toBe(null)
  })

  it('supports custom loaders on MantineProvider', () => {
    const { container } = render(() => h(Loader), {
      components: {
        Loader: Loader.extend({
          defaultProps: { type: 'custom', loaders: { ...defaultLoaders, custom: customLoader } },
        }),
      },
    })
    expect(container.querySelector('[data-custom-loader]')).not.toBe(null)
  })

  it('sets data-size attribute', async () => {
    const { container, rerender } = render(() => h(Loader, { size: 'xl' }))
    expect(container.querySelector('[data-size="xl"]')).not.toBe(null)

    await rerender(() => h(Loader, { size: 100 }))
    expect(container.querySelector('[data-size]')).toBe(null)
  })

  it('exposes defaultLoaders as static property', () => {
    expect(Loader.defaultLoaders).toStrictEqual(defaultLoaders)
  })

  it('renders Loader variants through loader registry', () => {
    const dots = withProvider(Loader, { type: 'dots', size: 'lg', color: 'red.6' })
    expect(dots.find('.mantine-Loader-root').attributes('style')).toContain(
      '--loader-size: var(--loader-size-lg)',
    )
    expect(dots.findAll('span').length).toBeGreaterThanOrEqual(4)

    const custom = withProvider(Loader, {}, () => h('span', { id: 'custom-loader' }, 'Loading'))
    expect(custom.find('#custom-loader').text()).toBe('Loading')
  })
})
