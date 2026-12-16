import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { render, tests } from '@mantine-vue-tests/core'
import { Marquee } from './Marquee'

const content = () => 'Test content'

/** Renders inside `MantineProvider` and returns the Vue Test Utils wrapper. */
function withProvider(props: Record<string, any> = {}) {
  return render(() => h(Marquee, props, () => 'Item')).wrapper
}

const root = (container: Element) => container.querySelector('.mantine-Marquee-root')!
const marquee =
  (props: Record<string, any> = {}) =>
  () =>
    h(Marquee, props, content)

describe('@mantine-vue/core/Marquee', () => {
  tests.itSupportsSystemProps({
    component: Marquee,
    props: {},
    slots: { default: content },
    varsResolver: true,
    children: false,
    displayName: 'Marquee',
    stylesApiSelectors: ['root', 'content', 'group'],
  })

  it('renders children in all group elements', () => {
    const { container } = render(() => h(Marquee, { repeat: 4 }, () => 'test-children'))
    const groups = container.querySelectorAll('.mantine-Marquee-group')
    expect(groups).toHaveLength(4)
    groups.forEach((group) => {
      expect(group.textContent).toBe('test-children')
    })
  })

  it('sets data-orientation attribute based on orientation prop', async () => {
    const { container, rerender } = render(marquee({ orientation: 'horizontal' }))
    expect(root(container).getAttribute('data-orientation')).toBe('horizontal')

    await rerender(marquee({ orientation: 'vertical' }))
    expect(root(container).getAttribute('data-orientation')).toBe('vertical')
  })

  it('sets data-reverse attribute when reverse prop is true', async () => {
    const { container, rerender } = render(marquee({ reverse: false }))
    expect(root(container).hasAttribute('data-reverse')).toBe(false)

    await rerender(marquee({ reverse: true }))
    expect(root(container).hasAttribute('data-reverse')).toBe(true)
  })

  it('sets data-pause-on-hover attribute when pauseOnHover prop is true', async () => {
    const { container, rerender } = render(marquee({ pauseOnHover: false }))
    expect(root(container).hasAttribute('data-pause-on-hover')).toBe(false)

    await rerender(marquee({ pauseOnHover: true }))
    expect(root(container).hasAttribute('data-pause-on-hover')).toBe(true)
  })

  it('renders correct number of groups based on repeat prop', async () => {
    const { container, rerender } = render(marquee({ repeat: 4 }))
    expect(container.querySelectorAll('.mantine-Marquee-group')).toHaveLength(4)

    await rerender(marquee({ repeat: 2 }))
    expect(container.querySelectorAll('.mantine-Marquee-group')).toHaveLength(2)
  })

  it('supports duration prop', () => {
    const { container } = render(marquee({ duration: 10000 }))
    expect((root(container) as HTMLElement).style.getPropertyValue('--marquee-duration')).toBe(
      '10000ms',
    )
  })

  it('supports gap prop', () => {
    const { container } = render(marquee({ gap: 'xl' }))
    expect((root(container) as HTMLElement).style.getPropertyValue('--marquee-gap')).toBe(
      'var(--mantine-spacing-xl)',
    )
  })

  it('sets data-fade-edges attribute when fadeEdges prop is true (default)', () => {
    const { container } = render(marquee())
    expect(root(container).hasAttribute('data-fade-edges')).toBe(true)
  })

  it('does not set data-fade-edges attribute when fadeEdges prop is false', () => {
    const { container } = render(marquee({ fadeEdges: false }))
    expect(root(container).hasAttribute('data-fade-edges')).toBe(false)
  })

  it('supports fadeEdgeColor prop', () => {
    const { container } = render(marquee({ fadeEdgeColor: 'red' }))
    expect((root(container) as HTMLElement).style.getPropertyValue('--marquee-fade-color')).toBe(
      'red',
    )
  })

  it('supports fadeEdgeSize prop', () => {
    const { container } = render(marquee({ fadeEdgeSize: '10%' }))
    expect((root(container) as HTMLElement).style.getPropertyValue('--marquee-fade-size')).toBe(
      '10%',
    )
  })

  it('sets orientation and motion attributes', () => {
    const wrapper = withProvider({
      orientation: 'vertical',
      reverse: true,
      pauseOnHover: true,
      fadeEdges: false,
    })
    const root = wrapper.find('.mantine-Marquee-root')

    expect(root.attributes('data-orientation')).toBe('vertical')
    expect(root.attributes('data-reverse')).toBe('true')
    expect(root.attributes('data-pause-on-hover')).toBe('true')
    expect(root.attributes('data-fade-edges')).toBeUndefined()

    expect(withProvider().find('.mantine-Marquee-root').attributes('data-fade-edges')).toBe('true')
  })

  it('sets animation and fade variables', () => {
    const wrapper = withProvider({
      duration: 10000,
      gap: 'xl',
      fadeEdgeColor: 'red',
      fadeEdgeSize: '10%',
    })
    const root = wrapper.find('.mantine-Marquee-root')

    expect(root.attributes('style')).toContain('--marquee-duration: 10000ms')
    expect(root.attributes('style')).toContain('--marquee-gap: var(--mantine-spacing-xl)')
    expect(root.attributes('style')).toContain('--marquee-fade-color: red')
    expect(root.attributes('style')).toContain('--marquee-fade-size: 10%')
  })
})
