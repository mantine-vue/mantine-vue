import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { fireEvent, getByRole, render } from '@mantine-vue-tests/core'
import { NumberInput } from './NumberInput'

const getInput = () => getByRole('textbox') as HTMLInputElement
const expectValue = (value: string) => expect(getInput().value).toBe(value)
const key = (key: string, init: KeyboardEventInit = {}) =>
  fireEvent.keyDown(getInput(), { key, ...init })

describe('@mantine-vue/core/NumberInput large and small steps', () => {
  it('increments by largeStep with Shift + ArrowUp and decrements with Shift + ArrowDown', async () => {
    render(() => h(NumberInput, { defaultValue: 0, largeStep: 10 }))
    await key('ArrowUp', { shiftKey: true })
    expectValue('10')
    await key('ArrowDown', { shiftKey: true })
    expectValue('0')
  })

  it('uses 10 × step as the default largeStep', async () => {
    render(() => h(NumberInput, { defaultValue: 0, step: 2 }))
    await key('ArrowUp', { shiftKey: true })
    expectValue('20')
  })

  it('increments/decrements by largeStep with PageUp and PageDown', async () => {
    render(() => h(NumberInput, { defaultValue: 50, largeStep: 25 }))
    await key('PageUp')
    expectValue('75')
    await key('PageDown')
    expectValue('50')
  })

  it('increments by smallStep with Alt + ArrowUp when smallStep is set', async () => {
    render(() => h(NumberInput, { defaultValue: 1, smallStep: 0.5 }))
    await key('ArrowUp', { altKey: true })
    expectValue('1.5')
  })

  it('falls back to step on Alt + ArrowUp when smallStep is not set', async () => {
    render(() => h(NumberInput, { defaultValue: 1, step: 2 }))
    await key('ArrowUp', { altKey: true })
    expectValue('3')
  })

  it('clamps largeStep to max and calls onMaxReached', async () => {
    const spy = vi.fn()
    render(() =>
      h(NumberInput, { min: 0, max: 10, defaultValue: 5, largeStep: 10, onMaxReached: spy }),
    )
    await key('PageUp')
    expect(spy).toHaveBeenCalledTimes(1)
    expectValue('10')
  })

  it('clamps largeStep to min and calls onMinReached', async () => {
    const spy = vi.fn()
    render(() =>
      h(NumberInput, { min: 0, max: 10, defaultValue: 5, largeStep: 10, onMinReached: spy }),
    )
    await key('PageDown')
    expect(spy).toHaveBeenCalledTimes(1)
    expectValue('0')
  })

  it('rounds a decimal largeStep without floating point drift', async () => {
    render(() => h(NumberInput, { defaultValue: 0.1, largeStep: 0.25, decimalScale: 2 }))
    await key('ArrowUp', { shiftKey: true })
    expectValue('0.35')
  })

  it('honors largeStep in bigint mode', async () => {
    render(() => h(NumberInput, { defaultValue: BigInt(100), largeStep: BigInt(50) }))
    await key('ArrowUp', { shiftKey: true })
    expectValue('150')
    await key('PageDown')
    expectValue('100')
  })

  it('ignores smallStep in bigint mode and steps by step on Alt + ArrowUp', async () => {
    render(() => h(NumberInput, { defaultValue: BigInt(100), step: BigInt(5), smallStep: 2 }))
    await key('ArrowUp', { altKey: true })
    expectValue('105')
  })

  it('does not step by largeStep when readOnly', async () => {
    render(() => h(NumberInput, { defaultValue: 0, largeStep: 10, readOnly: true }))
    await key('PageUp')
    expectValue('0')
  })

  it('does not step by largeStep when withKeyboardEvents is false', async () => {
    render(() => h(NumberInput, { defaultValue: 0, largeStep: 10, withKeyboardEvents: false }))
    await key('ArrowUp', { shiftKey: true })
    expectValue('0')
  })
})
