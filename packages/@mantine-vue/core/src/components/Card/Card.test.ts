import { describe, expect, it } from 'vitest'
import { h, ref } from 'vue'
import { render, tests } from '@mantine-vue-tests/core'
import { Card, CardSection } from './index'

const defaultSlots = { default: () => h(CardSection) }

function withProvider(children: any, props: Record<string, any> = {}) {
  return render(() => h(Card, props, children)).wrapper
}

describe('@mantine-vue/core/Card', () => {
  tests.itFollowsParentChildren({ component: Card })

  tests.itSupportsSystemProps({
    component: Card,
    slots: defaultSlots,
    varsResolver: true,
    polymorphic: true,
    children: true,
    displayName: 'Card',
    stylesApiSelectors: ['root', 'section'],
  })

  it('sets data-first-section and data-last-section props to first and last Card.Section components', () => {
    const { container } = render(() =>
      h(Card, null, () => [
        h(Card.Section),
        h('div', 'Content'),
        h(Card.Section),
        h('div', 'Content'),
        h(Card.Section),
      ]),
    )

    const sections = container.querySelectorAll('.mantine-Card-section')
    expect(sections[0].hasAttribute('data-first-section')).toBe(true)
    expect(sections[0].hasAttribute('data-last-section')).toBe(false)
    expect(sections[1].hasAttribute('data-first-section')).toBe(false)
    expect(sections[1].hasAttribute('data-last-section')).toBe(false)
    expect(sections[2].hasAttribute('data-first-section')).toBe(false)
    expect(sections[2].hasAttribute('data-last-section')).toBe(true)
  })

  it('assigns data-orientation attribute based on orientation prop on root and sections', () => {
    const { container } = render(() =>
      h(Card, { orientation: 'horizontal' }, () => [
        h(Card.Section),
        h('div', 'Content'),
        h(Card.Section),
      ]),
    )

    expect(container.querySelector('.mantine-Card-root')!.getAttribute('data-orientation')).toBe(
      'horizontal',
    )
    container.querySelectorAll('.mantine-Card-section').forEach((section) => {
      expect(section.getAttribute('data-orientation')).toBe('horizontal')
    })
  })

  it('exports Card.Section component', () => {
    expect(Card.Section).toBe(CardSection)
  })

  it('updates root class when the class attribute changes', async () => {
    const selected = ref(false)
    const wrapper = render(() => h(Card, { class: { selected: selected.value } })).wrapper

    expect(wrapper.find('.mantine-Card-root').classes()).not.toContain('selected')

    selected.value = true
    await wrapper.vm.$nextTick()

    expect(wrapper.find('.mantine-Card-root').classes()).toContain('selected')

    selected.value = false
    await wrapper.vm.$nextTick()

    expect(wrapper.find('.mantine-Card-root').classes()).not.toContain('selected')
  })

  it('renders root variables and orientation', () => {
    const wrapper = withProvider(() => 'Content', {
      padding: 'lg',
      shadow: 'sm',
      radius: 'md',
      withBorder: true,
      orientation: 'horizontal',
    })
    const root = wrapper.find('.mantine-Card-root')

    expect(root.attributes('data-orientation')).toBe('horizontal')
    expect(root.attributes('data-with-border')).toBe('true')
    expect(root.attributes('style')).toContain('--card-padding: var(--mantine-spacing-lg)')
    expect(root.attributes('style')).toContain('--paper-radius: var(--mantine-radius-md)')
  })
})
