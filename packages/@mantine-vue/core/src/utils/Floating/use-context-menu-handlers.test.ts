import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { mount } from '@vue/test-utils'
import { useContextMenuHandlers } from './use-context-menu-handlers'

describe('@mantine-vue/core/use-context-menu-handlers', () => {
  it('opens context menus at a virtual cursor reference', async () => {
    const open = vi.fn()
    const setReference = vi.fn()
    const wrapper = mount(
      defineComponent({
        setup() {
          const handlers = useContextMenuHandlers({
            childProps: {},
            opened: false,
            setReference,
            open,
          })
          // Spread like `cloneVNode` does: the handlers object exposes getter-only props
          return () => h('button', { ...handlers }, 'Target')
        },
      }),
    )
    await wrapper.find('button').trigger('contextmenu', { clientX: 20, clientY: 30 })
    expect(open).toHaveBeenCalledOnce()
    const virtual = setReference.mock.calls[0][0]
    expect(virtual.getBoundingClientRect()).toMatchObject({ x: 20, y: 30, width: 0, height: 0 })
  })
})
