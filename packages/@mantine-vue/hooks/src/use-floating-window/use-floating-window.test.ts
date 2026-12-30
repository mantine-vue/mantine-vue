import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, onMounted, reactive } from 'vue'
import { mount } from '@vue/test-utils'
import { useFloatingWindow, type UseFloatingWindowOptions } from './use-floating-window'

function renderWindow(initial: UseFloatingWindowOptions & { visible?: boolean } = {}) {
  const options = reactive({
    visible: true,
    initialPosition: { left: 10, top: 20 },
    constrainToViewport: false,
    constrainOffset: 0,
    enabled: true,
    ...initial,
  }) as UseFloatingWindowOptions & { visible: boolean }
  let result!: ReturnType<typeof useFloatingWindow>
  const wrapper = mount(
    defineComponent({
      setup() {
        result = useFloatingWindow(options)
        return () =>
          h('div', [options.visible ? h('div', { ref: result.ref, id: 'window' }) : null])
      },
    }),
    { attachTo: document.body },
  )
  return { options, result, wrapper, target: document.getElementById('window')! }
}

const mouse = (target: EventTarget, type: string, init: MouseEventInit = {}) =>
  target.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, ...init }))

describe('@mantine-vue/hooks/use-floating-window', () => {
  afterEach(() => {
    document.body.innerHTML = ''
    document.body.style.userSelect = ''
    document.body.style.webkitUserSelect = ''
  })

  it('clamps the current position and keeps dragging with updated options', async () => {
    const { options, target } = renderWindow()
    mouse(target, 'mousedown')
    mouse(document, 'mousemove', { clientX: 80, clientY: 30 })
    Object.assign(options, { constrainToViewport: true, constrainOffset: 40, axis: 'y' })
    await nextTick()
    expect([target.style.left, target.style.top]).toEqual(['80px', '40px'])
    mouse(document, 'mousemove', { clientX: 120, clientY: 90 })
    expect([target.style.left, target.style.top]).toEqual(['80px', '90px'])
    mouse(document, 'mouseup')
    Object.assign(options, { constrainToViewport: false, initialPosition: { left: 0, top: 0 } })
    await nextTick()
    expect([target.style.left, target.style.top]).toEqual(['80px', '90px'])
  })

  it.each(['disable', 'detach', 'unmount', 'release'])('ends the drag on %s', async (action) => {
    document.body.style.userSelect = 'text'
    document.body.style.webkitUserSelect = 'text'
    const onDragEnd = vi.fn()
    const onPositionChange = vi.fn()
    const { options, result, target, wrapper } = renderWindow({ onDragEnd, onPositionChange })
    mouse(target, 'mousedown')
    expect(document.body.style.userSelect).toBe('none')
    expect(result.isDragging.value).toBe(true)

    if (action === 'unmount') wrapper.unmount()
    else if (action === 'release') mouse(document, 'mouseup')
    else if (action === 'disable') options.enabled = false
    else options.visible = false
    await nextTick()

    expect(result.isDragging.value).toBe(false)
    expect(document.body.style.userSelect).toBe('text')
    expect(document.body.style.webkitUserSelect).toBe('text')
    expect(onDragEnd).toHaveBeenCalledTimes(1)
    mouse(document, 'mousemove', { clientX: 120 })
    mouse(document, 'mouseup')
    expect(onPositionChange).not.toHaveBeenCalled()
    expect(onDragEnd).toHaveBeenCalledTimes(1)
  })

  it('restores selection after dragging nested windows', () => {
    document.body.style.userSelect = 'text'
    mount(
      defineComponent({
        setup() {
          const outer = useFloatingWindow()
          const inner = useFloatingWindow()
          return () => h('div', { ref: outer.ref }, [h('div', { ref: inner.ref, id: 'inner' })])
        },
      }),
      { attachTo: document.body },
    )
    mouse(document.getElementById('inner')!, 'mousedown')
    expect(document.body.style.userSelect).toBe('none')
    mouse(document, 'mouseup')
    expect(document.body.style.userSelect).toBe('text')
  })

  it('preserves a position set on mount', async () => {
    mount(
      defineComponent({
        setup() {
          const { ref, setPosition } = useFloatingWindow({ initialPosition: { left: 10, top: 20 } })
          onMounted(() => setPosition({ left: 90 }))
          return () => h('div', { ref, id: 'window' })
        },
      }),
      { attachTo: document.body },
    )
    await nextTick()
    const { style } = document.getElementById('window')!
    expect([style.left, style.top]).toEqual(['90px', '20px'])
  })
})
