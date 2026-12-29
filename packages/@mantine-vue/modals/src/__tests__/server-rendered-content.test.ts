import { describe, expect, it } from 'vitest'
import { createSSRApp, defineComponent, h, nextTick } from 'vue'
import { render } from '@mantine-vue-tests/core'
import { closeModal, ModalsProvider, openModal } from '../index'

// Enables hydration: a component vnode mounted twice would be hydrated instead of rendered.
createSSRApp({ render: () => null })

const Content = defineComponent({
  props: { text: { type: String, required: true } },
  setup: (props) => () => h('i', { 'data-content': '' }, props.text),
})

const displayed = () => document.querySelector('[data-content]')?.textContent

describe('@mantine-vue/modals content in server-rendered apps', () => {
  it('displays the previous modal again after a nested modal is closed', async () => {
    render(() => h(ModalsProvider, { modalProps: { withinPortal: false } } as any, () => null))

    openModal({ modalId: 'first', children: h('div', [h(Content, { text: 'first' })]) })
    await nextTick()
    expect(displayed()).toBe('first')

    for (let i = 0; i < 2; i += 1) {
      openModal({ modalId: 'second', children: h('p', [h(Content, { text: 'second' })]) })
      await nextTick()
      expect(displayed()).toBe('second')
      closeModal('second')
      await nextTick()
      expect(displayed()).toBe('first')
    }

    closeModal('first')
    await nextTick()
  })
})
