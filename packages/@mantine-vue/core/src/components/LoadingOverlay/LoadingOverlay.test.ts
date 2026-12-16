import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { render, tests } from '@mantine-vue-tests/core'
import { LoadingOverlay } from './index'

function withProvider(props: Record<string, any> = {}) {
  return render(() => h(LoadingOverlay, props)).wrapper
}

describe('@mantine-vue/core/LoadingOverlay', () => {
  tests.itSupportsSystemProps({
    component: LoadingOverlay,
    props: { visible: true },
    varsResolver: true,
    displayName: 'LoadingOverlay',
    stylesApiSelectors: ['root', 'loader', 'overlay'],
  })

  it('renders when visible prop is true', () => {
    const { container } = render(() => h(LoadingOverlay, { visible: true }))
    expect(container.querySelector('.mantine-LoadingOverlay-root')).not.toBe(null)
  })

  it('does not render when visible prop is false', () => {
    const { container } = render(() => h(LoadingOverlay, { visible: false }))
    expect(container.querySelector('.mantine-LoadingOverlay-root')).toBe(null)
  })

  it('passes loaderProps to Loader component', () => {
    render(() =>
      h(LoadingOverlay, { visible: true, loaderProps: { 'data-testid': 'test-loader' } }),
    )
    expect(document.querySelectorAll('[data-testid="test-loader"]')).toHaveLength(1)
  })

  it('passes overlayProps to Overlay component', () => {
    render(() =>
      h(LoadingOverlay, { visible: true, overlayProps: { 'data-testid': 'test-overlay' } }),
    )
    expect(document.querySelectorAll('[data-testid="test-overlay"]')).toHaveLength(2)
  })

  it('renders custom loader via loader slot', () => {
    render(() =>
      h(
        LoadingOverlay,
        { visible: true },
        { loader: () => h('span', { 'data-testid': 'custom-loader' }, 'test-loader') },
      ),
    )
    expect(document.querySelector('[data-testid="custom-loader"]')!.textContent).toBe('test-loader')
  })

  it('passes loader and overlay props through component boundaries', () => {
    const wrapper = withProvider({
      visible: true,
      zIndex: 500,
      loaderProps: { 'data-testid': 'test-loader', type: 'bars' },
      overlayProps: { 'data-testid': 'test-overlay', backgroundOpacity: 0.5, blur: 2 },
    })
    const root = wrapper.find('.mantine-LoadingOverlay-root')

    expect(root.attributes('style')).toContain('--lo-z-index: 500')
    expect(wrapper.find('[data-testid="test-loader"]').exists()).toBe(true)
    expect(wrapper.findAll('[data-testid="test-overlay"]')).toHaveLength(2)
    expect(wrapper.findAll('.mantine-LoadingOverlay-overlay')).toHaveLength(2)
  })
})
