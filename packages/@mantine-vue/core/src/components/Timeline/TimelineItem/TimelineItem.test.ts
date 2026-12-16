import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { createContextContainer, getByText, render, tests } from '@mantine-vue-tests/core'
import { Timeline } from '../Timeline'
import { TimelineItem } from './TimelineItem'

const TestContainer = createContextContainer(TimelineItem, Timeline, {})

const defaultProps = {
  title: 'test-title',
  bullet: 'test-bullet',
  opposite: 'test-opposite',
}

describe('@mantine-vue/core/TimelineItem', () => {
  tests.itSupportsSystemProps({
    component: TestContainer,
    props: defaultProps,
    children: true,
    displayName: 'TimelineItem',
    stylesApiSelectors: [
      'itemBody',
      'itemContent',
      'itemBullet',
      'item',
      'itemTitle',
      'itemOpposite',
    ],
    stylesApiName: 'Timeline',
    compound: true,
    providerStylesApi: false,
    selector: '.mantine-Timeline-item',
  })

  it('renders given bullet', () => {
    render(() => h(TestContainer, { bullet: 'test-bullet' }))
    expect(getByText('test-bullet')).toBeTruthy()
  })

  it('renders given title', () => {
    render(() => h(TestContainer, { title: 'test-title' }))
    expect(getByText('test-title')).toBeTruthy()
  })

  it('renders given opposite content', () => {
    render(() => h(TestContainer, { opposite: 'test-opposite' }))
    expect(getByText('test-opposite')).toBeTruthy()
  })

  it('does not render itemOpposite element when opposite prop is not set', () => {
    const { container } = render(() => h(TestContainer))
    expect(container.querySelector('.mantine-Timeline-itemOpposite')).toBe(null)
  })

  it('renders itemOpposite element when opposite prop is set', () => {
    const { container } = render(() => h(TestContainer, { opposite: 'opposite content' }))
    expect(container.querySelector('.mantine-Timeline-itemOpposite')).not.toBe(null)
  })

  it('sets data-alternate attribute when alternate prop is set', () => {
    const { container } = render(() => h(TestContainer, { alternate: true }))
    expect(container.querySelector('.mantine-Timeline-item')!.hasAttribute('data-alternate')).toBe(
      true,
    )
  })

  it('does not set data-alternate attribute when alternate prop is not set', () => {
    const { container } = render(() => h(TestContainer))
    expect(container.querySelector('.mantine-Timeline-item')!.hasAttribute('data-alternate')).toBe(
      false,
    )
  })

  describe('Vue-specific behavior', () => {
    it('renders bullet and title from named slots', () => {
      const { container } = render(() =>
        h(Timeline, null, () =>
          h(
            TimelineItem,
            {},
            {
              bullet: () => h('span', { class: 'slot-bullet' }, 'B'),
              title: () => h('span', { class: 'slot-title' }, 'Step 1'),
              default: () => 'Body',
            },
          ),
        ),
      )
      expect(container.querySelector('.slot-bullet')).not.toBe(null)
      expect(container.querySelector('.slot-title')).not.toBe(null)
      expect(container.textContent).toContain('Body')
    })
  })
})
