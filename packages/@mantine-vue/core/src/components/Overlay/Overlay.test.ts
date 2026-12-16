import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { render, tests } from '@mantine-vue-tests/core'
import { Overlay } from './Overlay'

/** Renders inside `MantineProvider` and returns the Vue Test Utils wrapper. */
function withProvider(component: any, props: Record<string, any> = {}, children?: any) {
  return render(() => h(component, props, children)).wrapper
}

describe('@mantine-vue/core/Overlay', () => {
  tests.itSupportsSystemProps({
    component: Overlay,
    props: {},
    varsResolver: true,
    polymorphic: true,
    children: true,
    displayName: 'Overlay',
    stylesApiSelectors: ['root'],
  })

  it('sets data-fixed attribute based on fixed prop', async () => {
    const { container, rerender } = render(() => h(Overlay, { fixed: true }, () => 'test'))
    expect(container.querySelector('.mantine-Overlay-root')!.hasAttribute('data-fixed')).toBe(true)

    await rerender(() => h(Overlay, { fixed: false }, () => 'test'))
    expect(container.querySelector('.mantine-Overlay-root')!.hasAttribute('data-fixed')).toBe(false)
  })

  it('sets data-center attribute based on center prop', async () => {
    const { container, rerender } = render(() => h(Overlay, { center: true }, () => 'test'))
    expect(container.querySelector('.mantine-Overlay-root')!.hasAttribute('data-center')).toBe(true)

    await rerender(() => h(Overlay, { center: false }, () => 'test'))
    expect(container.querySelector('.mantine-Overlay-root')!.hasAttribute('data-center')).toBe(
      false,
    )
  })

  it('resolves Overlay variables and modifiers', () => {
    const wrapper = withProvider(Overlay, {
      color: '#fff',
      backgroundOpacity: 0.25,
      blur: 4,
      radius: 'sm',
      center: true,
      fixed: true,
    })
    const overlay = wrapper.find('.mantine-Overlay-root')

    expect(overlay.attributes('data-center')).toBe('true')
    expect(overlay.attributes('data-fixed')).toBe('true')
    expect(overlay.attributes('style')).toContain('--overlay-bg: rgba(255, 255, 255, 0.25)')
    expect(overlay.attributes('style')).toContain(
      '--overlay-filter: blur(calc(0.25rem * var(--mantine-scale)))',
    )
    expect(overlay.attributes('style')).toContain('--overlay-radius: var(--mantine-radius-sm)')
  })
})
