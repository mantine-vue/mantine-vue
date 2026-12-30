import { describe, expect, it, vi } from 'vitest'
import {
  createBlock,
  createElementVNode,
  createSSRApp,
  defineComponent,
  h,
  nextTick,
  openBlock,
  ref,
  type VNodeChild,
} from 'vue'
import { fireEvent, render } from '@mantine-vue-tests/core'
import { toMountableNode } from '../renderable-node'
import { Tooltip, TooltipFloating } from '../../components'

// Enables hydration: a component vnode mounted twice would be hydrated instead of rendered.
createSSRApp({ render: () => null })

const Label = defineComponent({
  props: { text: { type: String, default: 'label' } },
  setup: (props) => () => h('i', { class: 'label' }, props.text),
})

const labels = () => Array.from(document.querySelectorAll('.label')).map((el) => el.textContent)

describe('@mantine-vue/core/toMountableNode', () => {
  it('returns nodes that were never mounted as is', () => {
    const children = [h(Label), 'text', null]
    const node = h('div', children)
    expect(toMountableNode(node)).toBe(node)
    expect(toMountableNode(children)).toBe(children)
    expect(toMountableNode('text')).toBe('text')
    expect(toMountableNode(null)).toBe(null)
  })

  it.each<[string, () => VNodeChild]>([
    ['component', () => h(Label)],
    ['nested component', () => h('div', [h('span', [h(Label)])])],
    ['array', () => [h(Label), 'text']],
    ['component slot', () => h(Tooltip, { label: 'a' }, () => h(Label))],
  ])('renders the same vnode every time it is mounted: %s', async (_, create) => {
    const node = create()
    const Content = () => toMountableNode(node)
    const visible = ref(true)
    render(() => (visible.value ? h('div', [h(Content)]) : null))

    for (let i = 0; i < 3; i += 1) {
      expect(labels()).toEqual(['label'])
      visible.value = false
      await nextTick()
      expect(labels()).toEqual([])
      visible.value = true
      await nextTick()
    }
  })

  it('keeps compiled nodes updating after they were mounted again', async () => {
    const text = ref('first')
    const content = () => {
      openBlock()
      return createBlock('div', null, [
        createElementVNode('i', { class: 'label' }, text.value, 1 /* TEXT */),
      ])
    }
    const stale = content()
    const useStale = ref(true)
    const visible = ref(true)
    const Content = () => toMountableNode(useStale.value ? stale : content())
    render(() => (visible.value ? h('div', [h(Content)]) : null))

    visible.value = false
    await nextTick()
    visible.value = true
    await nextTick()
    expect(labels()).toEqual(['first'])

    text.value = 'second'
    useStale.value = false
    await nextTick()
    expect(labels()).toEqual(['second'])
  })
})

describe('Tooltip label slot', () => {
  it('does not require the label prop', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const slots = { default: () => h('button'), label: () => h(Label) }
    render(() => [
      h(Tooltip, { opened: true, withinPortal: false }, slots),
      h(TooltipFloating, { withinPortal: false }, slots),
    ])
    await nextTick()
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  it('renders components in the label each time the tooltip opens in server-rendered apps', async () => {
    // Opened by hover: the parent does not render again and passes the same slots.
    render(() =>
      h(
        Tooltip,
        { withinPortal: false },
        { default: () => h('button'), label: () => h('b', [h(Label)]) },
      ),
    )
    const button = document.querySelector('button')!

    for (let i = 0; i < 3; i += 1) {
      await fireEvent.mouseEnter(button)
      await nextTick()
      expect(labels()).toEqual(['label'])
      await fireEvent.mouseLeave(button)
      await nextTick()
      expect(labels()).toEqual([])
    }
  })
})
