import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { render, tests } from '@mantine-vue-tests/core'
import { Timeline } from './Timeline'
import { TimelineItem } from './TimelineItem/TimelineItem'

const items = () =>
  [1, 2, 3].map((index) =>
    h(
      Timeline.Item,
      {
        key: index,
        title: ['First', 'Second', 'Third'][index - 1],
        bullet: '$',
        opposite: `Opposite ${index}`,
      },
      () => String(index),
    ),
  )

describe('@mantine-vue/core/Timeline', () => {
  tests.itFollowsParentChildren({ component: Timeline })

  tests.itSupportsSystemProps({
    component: Timeline,
    props: {},
    slots: { default: items },
    varsResolver: true,
    displayName: 'Timeline',
    stylesApiSelectors: [
      'root',
      'itemBody',
      'itemContent',
      'itemBullet',
      'item',
      'itemTitle',
      'itemOpposite',
    ],
  })

  it('handles active item correctly', async () => {
    const { container, rerender } = render(() => h(Timeline, { active: 1 }, items))
    expect(container.querySelectorAll('.mantine-Timeline-item[data-active]')).toHaveLength(2)
    expect(container.querySelectorAll('.mantine-Timeline-item[data-line-active]')).toHaveLength(1)

    await rerender(() => h(Timeline, { active: 2 }, items))
    expect(container.querySelectorAll('.mantine-Timeline-item[data-active]')).toHaveLength(3)
    expect(container.querySelectorAll('.mantine-Timeline-item[data-line-active]')).toHaveLength(2)
  })

  it('sets data-opposite attribute when any item has opposite prop', async () => {
    const { container, rerender } = render(() =>
      h(Timeline, null, () => [
        h(Timeline.Item, { opposite: 'test' }, () => '1'),
        h(Timeline.Item, null, () => '2'),
      ]),
    )
    const root = () => container.querySelector('.mantine-Timeline-root')!
    expect(root().hasAttribute('data-opposite')).toBe(true)

    await rerender(() =>
      h(Timeline, null, () => [
        h(Timeline.Item, null, () => '1'),
        h(Timeline.Item, null, () => '2'),
      ]),
    )
    expect(root().hasAttribute('data-opposite')).toBe(false)
  })

  it('exposes TimelineItem as Timeline.Item', () => {
    expect(Timeline.Item).toBe(TimelineItem)
  })

  describe('Vue-specific behavior', () => {
    function renderTimeline(props: Record<string, any> = {}) {
      return render(() =>
        h(Timeline, props, () => [
          h(TimelineItem, { title: 'First', bullet: '1' }, () => 'First body'),
          h(TimelineItem, { title: 'Second', bullet: '2' }, () => 'Second body'),
          h(TimelineItem, { title: 'Third', bullet: '3' }, () => 'Third body'),
        ]),
      ).wrapper
    }

    /** Text of each child of the rendered item, in DOM order. */
    function itemChildren(timelineProps: Record<string, any>, itemProps: Record<string, any> = {}) {
      const { container } = render(() =>
        h(Timeline, timelineProps, () => [
          h(TimelineItem, { bullet: 'B', opposite: 'OPP', ...itemProps }, () => 'BODY'),
        ]),
      )
      const item = container.querySelector('.mantine-Timeline-item')!
      return Array.from(item.children).map((child) => (child.textContent || '').trim())
    }

    it('propagates active and line active states to items', () => {
      const wrapper = renderTimeline({ active: 1 })

      expect(wrapper.findAll('.mantine-Timeline-item[data-active]')).toHaveLength(2)
      expect(wrapper.findAll('.mantine-Timeline-item[data-line-active]')).toHaveLength(1)
    })
    it('supports reverse active state', () => {
      const wrapper = renderTimeline({ active: 1, reverseActive: true })

      expect(wrapper.findAll('.mantine-Timeline-item[data-active]')).toHaveLength(2)
      expect(wrapper.findAll('.mantine-Timeline-item[data-line-active]')).toHaveLength(2)
    })
    it('renders root variables, titles, bullets, and body content', () => {
      const wrapper = renderTimeline({ align: 'right', bulletSize: 24, lineWidth: 2, radius: 'sm' })
      const root = wrapper.find('.mantine-Timeline-root')

      expect(root.attributes('data-align')).toBe('right')
      expect(root.attributes('style')).toContain(
        '--tl-bullet-size: calc(1.5rem * var(--mantine-scale))',
      )
      expect(root.attributes('style')).toContain(
        '--tl-line-width: calc(0.125rem * var(--mantine-scale))',
      )
      expect(root.attributes('style')).toContain('--tl-radius: var(--mantine-radius-sm)')
      expect(wrapper.text()).toContain('First')
      expect(wrapper.text()).toContain('1')
      expect(wrapper.text()).toContain('First body')
    })
    it('places opposite before the bullet for align="left" without alternate', () => {
      expect(itemChildren({ align: 'left' })).toEqual(['OPP', 'B', 'BODY'])
    })
    it('places body before the bullet for align="left" with alternate', () => {
      expect(itemChildren({ align: 'left' }, { alternate: true })).toEqual(['BODY', 'B', 'OPP'])
    })
    it('places body before the bullet for align="right" without alternate', () => {
      expect(itemChildren({ align: 'right' })).toEqual(['BODY', 'B', 'OPP'])
    })
    it('places opposite before the bullet for align="right" with alternate', () => {
      expect(itemChildren({ align: 'right' }, { alternate: true })).toEqual(['OPP', 'B', 'BODY'])
    })
  })
})
