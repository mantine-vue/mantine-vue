import { fireEvent, render, tests } from '@mantine-vue-tests/core'
import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { Avatar, AvatarGroup } from './index'

const defaultProps = {}

function withProvider(component: any, props: Record<string, any> = {}, children?: any) {
  return render(() => h(component, props, children)).wrapper
}

describe('@mantine-vue/core/Avatar', () => {
  tests.itSupportsSystemProps({
    component: Avatar,
    props: defaultProps,
    varsResolver: true,
    polymorphic: true,
    children: true,
    displayName: 'Avatar',
    stylesApiSelectors: ['root', 'placeholder'],
  })

  it('sets data-within-group attribute when Avatar is rendered inside Avatar.Group', async () => {
    const { container, rerender } = render(() => h(Avatar.Group, null, () => h(Avatar)))
    expect(container.querySelector('.mantine-Avatar-root')!.hasAttribute('data-within-group')).toBe(
      true,
    )

    await rerender(() => h(Avatar))
    expect(container.querySelector('.mantine-Avatar-root')!.hasAttribute('data-within-group')).toBe(
      false,
    )
  })

  it('renders placeholder if src was not set', async () => {
    const { container, rerender } = render(() => h(Avatar))
    expect(container.querySelector('.mantine-Avatar-placeholder')).not.toBe(null)

    await rerender(() => h(Avatar, { src: 'image.png' }))
    expect(container.querySelector('.mantine-Avatar-placeholder')).toBe(null)

    await rerender(() => h(Avatar, { src: null }))
    expect(container.querySelector('.mantine-Avatar-placeholder')).not.toBe(null)
  })

  it('sets image src and alt attributes based on props', () => {
    const { container } = render(() => h(Avatar, { src: 'image.png', alt: 'test-alt' }))
    const image = container.querySelector('img')!

    expect(image.getAttribute('src')).toBe('image.png')
    expect(image.getAttribute('alt')).toBe('test-alt')
  })

  it('displays placeholder if image failed to load', async () => {
    const { container } = render(() => h(Avatar, { src: 'image.png', alt: 'test-alt' }))
    expect(container.querySelector('.mantine-Avatar-placeholder')).toBe(null)

    await fireEvent.dispatch(container.querySelector('img')!, new Event('error'))
    expect(container.querySelector('.mantine-Avatar-placeholder')).not.toBe(null)
  })

  it('passes down imageProps to img element', () => {
    const { container } = render(() =>
      h(Avatar, { src: 'image.png', alt: 'test-alt', imageProps: { 'aria-label': 'test-label' } }),
    )
    expect(container.querySelector('img')!.getAttribute('aria-label')).toBe('test-label')
  })

  it('exposes AvatarGroup component', () => {
    expect(Avatar.Group).toBe(AvatarGroup)
  })

  it('renders initials placeholder and variant variables', () => {
    const wrapper = withProvider(Avatar, {
      name: 'John Doe',
      color: 'initials',
      size: 'lg',
      radius: 'md',
      variant: 'light',
    })
    const root = wrapper.find('.mantine-Avatar-root')

    expect(wrapper.find('.mantine-Avatar-placeholder').text()).toBe('JD')
    expect(root.attributes('style')).toContain('--avatar-size: var(--avatar-size-lg)')
    expect(root.attributes('style')).toContain('--avatar-radius: var(--mantine-radius-md)')
    expect(root.attributes('style')).toContain('--avatar-bg: var(--mantine-color-lime-light)')
  })

  it('sets within-group attribute and group spacing', () => {
    const wrapper = render(() =>
      h(AvatarGroup, { spacing: 'lg' }, () => [h(Avatar), h(Avatar)]),
    ).wrapper

    expect(wrapper.find('.mantine-AvatarGroup-group').attributes('style')).toContain(
      '--ag-spacing: var(--mantine-spacing-lg)',
    )
    wrapper.findAll('.mantine-Avatar-root').forEach((avatar) => {
      expect(avatar.attributes('data-within-group')).toBe('true')
    })
  })
})
