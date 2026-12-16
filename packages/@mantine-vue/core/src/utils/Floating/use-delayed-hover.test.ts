import { describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'
import { mount } from '@vue/test-utils'
import { useDelayedHover } from './use-delayed-hover'

describe('@mantine-vue/core/use-delayed-hover', () => {
  it('supports delayed hover and cancels the opposite pending action', () => {
    vi.useFakeTimers()
    const open = vi.fn()
    const close = vi.fn()
    let handlers!: ReturnType<typeof useDelayedHover>
    const wrapper = mount(
      defineComponent({
        setup() {
          handlers = useDelayedHover({ open, close, openDelay: 100, closeDelay: 50 })
          return () => null
        },
      }),
    )
    handlers.openDropdown()
    vi.advanceTimersByTime(50)
    handlers.closeDropdown()
    vi.advanceTimersByTime(50)
    expect(open).not.toHaveBeenCalled()
    expect(close).toHaveBeenCalledOnce()
    wrapper.unmount()
    vi.useRealTimers()
  })
})
