import { defineComponent, h, nextTick, shallowRef, type PropType } from 'vue'
import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { useTilt, type UseTiltOptions } from './use-tilt'

const Target = defineComponent({
  props: { options: Object as PropType<UseTiltOptions> },
  setup(props) {
    const { ref, roll, tilt, source } = useTilt<HTMLDivElement>({
      ...props.options,
      trackWindow: () => props.options?.trackWindow as boolean | undefined,
      resetOnLeave: () => props.options?.resetOnLeave as boolean | undefined,
    })
    return () =>
      h('div', { 'data-testid': 'target', ref }, `${source.value} ${roll.value} ${tilt.value}`)
  },
})

function render(options?: UseTiltOptions) {
  const current = shallowRef(options)
  const wrapper = mount(
    defineComponent({ setup: () => () => h(Target, { options: current.value }) }),
    { attachTo: document.body },
  )
  const target = wrapper.get('[data-testid="target"]').element as HTMLElement
  return {
    target,
    unmount: () => wrapper.unmount(),
    rerender: async (next?: UseTiltOptions) => {
      current.value = next
      await nextTick()
    },
  }
}

function mockRect(node: HTMLElement) {
  node.getBoundingClientRect = () =>
    ({ left: 0, top: 0, width: 200, height: 100, right: 200, bottom: 100, x: 0, y: 0 }) as DOMRect
}

async function mouseMove(target: EventTarget, clientX: number, clientY: number) {
  target.dispatchEvent(new MouseEvent('mousemove', { clientX, clientY, bubbles: true }))
  await nextTick()
}

async function fireOrientation(beta: number | null, gamma: number | null) {
  const event = new Event('deviceorientation') as any
  event.beta = beta
  event.gamma = gamma
  window.dispatchEvent(event)
  await nextTick()
}

describe('@mantine-vue/hooks/use-tilt', () => {
  it('returns correct initial value', () => {
    let result!: ReturnType<typeof useTilt>
    const wrapper = mount(
      defineComponent({
        setup() {
          result = useTilt()
          return () => null
        },
      }),
    )
    expect(result.roll.value).toBe(0)
    expect(result.tilt.value).toBe(0)
    expect(result.source.value).toBe('mouse')
    expect(result.ref.value).toBeNull()
    wrapper.unmount()
  })

  it('computes roll and tilt from the cursor position relative to the target center', async () => {
    const { target, unmount } = render()
    mockRect(target)

    await mouseMove(target, 150, 25)
    expect(target.textContent).toBe('mouse 0.25 0.25')

    await mouseMove(target, 100, 50)
    expect(target.textContent).toBe('mouse 0 0')
    unmount()
  })

  it('applies mouse adjust functions to the raw values', async () => {
    const { target, unmount } = render({
      mouseRollAdjust: (value) => value * 2,
      mouseTiltAdjust: (value) => value * 4,
    })
    mockRect(target)

    await mouseMove(target, 150, 25)
    expect(target.textContent).toBe('mouse 0.5 1')
    unmount()
  })

  it('does not update when the target has no size', async () => {
    const { target, unmount } = render()
    await mouseMove(target, 150, 25)
    expect(target.textContent).toBe('mouse 0 0')
    unmount()
  })

  it('resets roll and tilt to 0 when the pointer leaves the target by default', async () => {
    const { target, unmount } = render()
    mockRect(target)

    await mouseMove(target, 150, 25)
    expect(target.textContent).toBe('mouse 0.25 0.25')

    target.dispatchEvent(new MouseEvent('mouseleave'))
    await nextTick()
    expect(target.textContent).toBe('mouse 0 0')
    unmount()
  })

  it('does not reset on leave when resetOnLeave is false', async () => {
    const { target, unmount } = render({ resetOnLeave: false })
    mockRect(target)

    await mouseMove(target, 150, 25)
    target.dispatchEvent(new MouseEvent('mouseleave'))
    await nextTick()
    expect(target.textContent).toBe('mouse 0.25 0.25')
    unmount()
  })

  it('reacts to pointer movement anywhere on the page when trackWindow is true', async () => {
    const { target, unmount } = render({ trackWindow: true })
    mockRect(target)

    await mouseMove(window, 150, 25)
    expect(target.textContent).toBe('mouse 0.25 0.25')
    unmount()
  })

  it('switches source to deviceOrientation and computes roll/tilt from beta/gamma', async () => {
    const { target, unmount } = render()
    await fireOrientation(45, -90)
    expect(target.textContent).toBe('deviceOrientation -0.5 -1')
    unmount()
  })

  it('ignores empty or zero device orientation readings before the source is active', async () => {
    const { target, unmount } = render()

    await fireOrientation(null, null)
    expect(target.textContent).toBe('mouse 0 0')

    await fireOrientation(0, 0)
    expect(target.textContent).toBe('mouse 0 0')
    unmount()
  })

  it('processes neutral readings once device orientation is active', async () => {
    const { target, unmount } = render()

    await fireOrientation(45, 90)
    expect(target.textContent).toBe('deviceOrientation -0.5 1')

    await fireOrientation(0, 0)
    expect(target.textContent).toBe('deviceOrientation 0 0')
    unmount()
  })

  it('gives device orientation priority over the mouse once it is available', async () => {
    const { target, unmount } = render()
    mockRect(target)

    await fireOrientation(90, 90)
    expect(target.textContent).toBe('deviceOrientation -1 1')

    await mouseMove(target, 150, 25)
    expect(target.textContent).toBe('deviceOrientation -1 1')
    unmount()
  })

  it('applies device orientation adjust functions', async () => {
    const { target, unmount } = render({
      deviceOrientationRollAdjust: (value) => value * 2,
      deviceOrientationTiltAdjust: (value) => value + 1,
    })
    await fireOrientation(45, 45)
    expect(target.textContent).toBe('deviceOrientation -1 1.5')
    unmount()
  })

  it('removes the deviceorientation listener on unmount', () => {
    const removeSpy = vi.spyOn(window, 'removeEventListener')
    const { unmount } = render()
    unmount()
    expect(removeSpy).toHaveBeenCalledWith('deviceorientation', expect.any(Function))
    removeSpy.mockRestore()
  })

  it('removes mousemove and mouseleave listeners from the target on unmount', () => {
    const { target, unmount } = render()
    const removeSpy = vi.spyOn(target, 'removeEventListener')

    unmount()

    expect(removeSpy).toHaveBeenCalledWith('mousemove', expect.any(Function))
    expect(removeSpy).toHaveBeenCalledWith('mouseleave', expect.any(Function))
  })

  it('rebinds mousemove listener when trackWindow changes', async () => {
    const { target, rerender, unmount } = render()
    mockRect(target)

    await rerender({ trackWindow: true })
    await mouseMove(window, 150, 25)
    expect(target.textContent).toBe('mouse 0.25 0.25')

    await rerender({ trackWindow: false })
    await mouseMove(window, 100, 50)
    expect(target.textContent).toBe('mouse 0.25 0.25')

    await mouseMove(target, 100, 50)
    expect(target.textContent).toBe('mouse 0 0')
    unmount()
  })
})
