import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { fireEvent, getByRole, getAllByRole, render } from '@mantine-vue-tests/core'
import { RangeSlider } from '../RangeSlider/RangeSlider'
import { Slider } from './Slider'

const press = (element: Element, key: string, init: KeyboardEventInit = {}) =>
  fireEvent.keyDown(element, { key, ...init })

describe('@mantine-vue/core/Slider largeStep', () => {
  it('moves by largeStep with Shift + Arrow keys', async () => {
    const spy = vi.fn()
    render(() => h(Slider, { defaultValue: 50, step: 1, largeStep: 10, onChange: spy }))
    const slider = getByRole('slider')
    await press(slider, 'ArrowUp', { shiftKey: true })
    expect(spy).toHaveBeenLastCalledWith(60)
    await press(slider, 'ArrowDown', { shiftKey: true })
    expect(spy).toHaveBeenLastCalledWith(50)
    await press(slider, 'ArrowRight', { shiftKey: true })
    expect(spy).toHaveBeenLastCalledWith(60)
    await press(slider, 'ArrowLeft', { shiftKey: true })
    expect(spy).toHaveBeenLastCalledWith(50)
  })

  it('uses 10 × step as the default largeStep', async () => {
    const spy = vi.fn()
    render(() => h(Slider, { defaultValue: 0, step: 2, onChange: spy }))
    await press(getByRole('slider'), 'ArrowUp', { shiftKey: true })
    expect(spy).toHaveBeenLastCalledWith(20)
  })

  it('moves by largeStep with PageUp and PageDown', async () => {
    const spy = vi.fn()
    render(() => h(Slider, { defaultValue: 50, largeStep: 10, onChange: spy }))
    await press(getByRole('slider'), 'PageUp')
    expect(spy).toHaveBeenLastCalledWith(60)
    await press(getByRole('slider'), 'PageDown')
    expect(spy).toHaveBeenLastCalledWith(50)
  })

  it('still moves by step with plain arrow keys when largeStep is set', async () => {
    const spy = vi.fn()
    render(() => h(Slider, { defaultValue: 50, step: 1, largeStep: 10, onChange: spy }))
    await press(getByRole('slider'), 'ArrowRight')
    expect(spy).toHaveBeenLastCalledWith(51)
  })

  it('clamps largeStep to min and max', async () => {
    const spy = vi.fn()
    render(() => h(Slider, { defaultValue: 95, min: 0, max: 100, largeStep: 10, onChange: spy }))
    await press(getByRole('slider'), 'PageUp')
    expect(spy).toHaveBeenLastCalledWith(100)
    await press(getByRole('slider'), 'PageDown')
    await press(getByRole('slider'), 'PageDown')
    await press(getByRole('slider'), 'PageDown')
    expect(spy).toHaveBeenLastCalledWith(70)
  })

  it('ignores largeStep and stays mark-to-mark when restrictToMarks is set', async () => {
    const spy = vi.fn()
    render(() =>
      h(Slider, {
        defaultValue: 50,
        marks: [{ value: 0 }, { value: 25 }, { value: 50 }, { value: 75 }, { value: 100 }],
        restrictToMarks: true,
        largeStep: 10,
        onChange: spy,
      }),
    )
    const slider = getByRole('slider')
    await press(slider, 'ArrowRight', { shiftKey: true })
    expect(spy).toHaveBeenLastCalledWith(75)
    await press(slider, 'PageUp')
    expect(spy).toHaveBeenLastCalledWith(100)
    await press(slider, 'PageDown')
    expect(spy).toHaveBeenLastCalledWith(75)
  })

  it('calls onChangeEnd with the final value after largeStep', async () => {
    const spy = vi.fn()
    render(() => h(Slider, { defaultValue: 50, largeStep: 10, onChangeEnd: spy }))
    await press(getByRole('slider'), 'ArrowUp', { shiftKey: true })
    expect(spy).toHaveBeenLastCalledWith(60)
  })

  it('preserves a decimal largeStep that is more precise than step', async () => {
    const spy = vi.fn()
    render(() =>
      h(Slider, { defaultValue: 1, min: 0, max: 10, step: 1, largeStep: 0.25, onChange: spy }),
    )
    await press(getByRole('slider'), 'ArrowUp', { shiftKey: true })
    expect(spy).toHaveBeenLastCalledWith(1.25)
  })
})

describe('@mantine-vue/core/RangeSlider largeStep', () => {
  it('moves the focused thumb by largeStep with Shift + Arrow and PageUp/PageDown', async () => {
    const spy = vi.fn()
    render(() => h(RangeSlider, { defaultValue: [20, 80], step: 1, largeStep: 10, onChange: spy }))
    const [first, second] = getAllByRole('slider')
    await press(first, 'ArrowRight', { shiftKey: true })
    expect(spy).toHaveBeenLastCalledWith([30, 80])
    await press(second, 'PageDown')
    expect(spy).toHaveBeenLastCalledWith([30, 70])
    await press(second, 'ArrowUp')
    expect(spy).toHaveBeenLastCalledWith([30, 71])
  })

  it('uses 10 × step as the default largeStep and clamps to max', async () => {
    const spy = vi.fn()
    render(() => h(RangeSlider, { defaultValue: [20, 95], step: 2, onChange: spy }))
    const [, second] = getAllByRole('slider')
    await press(second, 'PageUp')
    expect(spy).toHaveBeenLastCalledWith([20, 100])
  })
})
