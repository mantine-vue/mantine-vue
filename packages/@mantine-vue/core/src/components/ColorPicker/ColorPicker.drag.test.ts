import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { render } from '@mantine-vue-tests/core'
import { ColorPicker } from './index'

const ControlledPicker = defineComponent({
  props: { onChange: Function, onChangeEnd: Function, format: String },
  setup(props) {
    const value = ref('rgba(153, 77, 77, 1)')
    return () =>
      h(ColorPicker, {
        format: props.format,
        modelValue: value.value,
        onChangeEnd: props.onChangeEnd,
        onChange: (color: string) => {
          value.value = color
          props.onChange?.(color)
        },
      })
  },
})

function dispatchMouse(target: EventTarget, type: string, clientX = 0) {
  target.dispatchEvent(
    new MouseEvent(type, { bubbles: true, cancelable: true, clientX, clientY: 40 }),
  )
}

async function movePointer(target: Element, x: number, start = false) {
  dispatchMouse(start ? target : document, start ? 'mousedown' : 'mousemove', x)
  await vi.advanceTimersByTimeAsync(20)
}

async function release() {
  dispatchMouse(document, 'mouseup')
  await vi.advanceTimersByTimeAsync(20)
}

function mockRect(target: Element) {
  vi.spyOn(target, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 100))
}

describe('@mantine-vue/core/ColorPicker dragging', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it.each(['controlled', 'uncontrolled'])(
    'reports the current color after repeated positions in %s mode',
    async (mode) => {
      const onChange = vi.fn()
      const onChangeEnd = vi.fn()
      const props = { format: 'rgba', onChange, onChangeEnd }
      const { container } = render(() =>
        mode === 'controlled'
          ? h(ControlledPicker, props)
          : h(ColorPicker, { ...props, defaultValue: 'rgba(153, 77, 77, 1)' }),
      )
      const target = container.querySelector('.mantine-ColorPicker-saturation')!
      mockRect(target)

      const positions = [20, 20.1, 20.2, 35, 35.1, 35.2, 95]
      const colors = [
        'rgba(153, 122, 122, 1)',
        'rgba(153, 122, 122, 1)',
        'rgba(153, 122, 122, 1)',
        'rgba(153, 99, 99, 1)',
        'rgba(153, 99, 99, 1)',
        'rgba(153, 99, 99, 1)',
        'rgba(153, 8, 8, 1)',
      ]

      for (const [index, x] of positions.entries()) {
        await movePointer(target, x, index === 0)
        expect(onChange).toHaveBeenNthCalledWith(index + 1, colors[index])
        expect(onChangeEnd).not.toHaveBeenCalled()
      }

      await release()

      expect(onChange).toHaveBeenCalledTimes(positions.length)
      expect(onChangeEnd).toHaveBeenCalledTimes(1)
      expect(onChangeEnd).toHaveBeenLastCalledWith(colors[colors.length - 1])
    },
  )

  it('uses a changed controlled value for the next drag', async () => {
    const onChange = vi.fn()
    const { container, rerender } = render(() =>
      h(ColorPicker, { modelValue: '#ff0000', format: 'rgba', onChange }),
    )
    await rerender(() => h(ColorPicker, { modelValue: '#0000ff', format: 'rgba', onChange }))

    const target = container.querySelector('.mantine-ColorPicker-saturation')!
    mockRect(target)

    await movePointer(target, 50, true)

    expect(onChange).toHaveBeenLastCalledWith('rgba(77, 77, 153, 1)')
    await release()
  })

  it('uses an uncontrolled swatch selection for the next drag', async () => {
    const onChange = vi.fn()
    const { container } = render(() =>
      h(ColorPicker, {
        defaultValue: '#ff0000',
        format: 'rgba',
        swatches: ['#0000ff'],
        onChange,
      }),
    )

    dispatchMouse(container.querySelector('[data-swatch]')!, 'click')
    await vi.advanceTimersByTimeAsync(20)
    const target = container.querySelector('.mantine-ColorPicker-saturation')!
    mockRect(target)

    await movePointer(target, 50, true)

    expect(onChange).toHaveBeenLastCalledWith('rgba(77, 77, 153, 1)')
    await release()
  })
})
