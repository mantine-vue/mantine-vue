import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { fireEvent, render, tests } from '@mantine-vue-tests/core'
import { ColorWheel } from './index'

const defaultProps = { 'aria-label': 'Test wheel' }

function mockRect(element: HTMLElement) {
  element.getBoundingClientRect = () =>
    ({ left: 0, top: 0, width: 200, height: 200, right: 200, bottom: 200, x: 0, y: 0 }) as DOMRect
}

function pointAt(degree: number) {
  const radians = (degree * Math.PI) / 180
  return { clientX: 100 + 90 * Math.sin(radians), clientY: 100 - 90 * Math.cos(radians) }
}

const mouseMove = (target: EventTarget, init: MouseEventInit) => {
  target.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, ...init }))
}

function renderWheel(props: Record<string, any> = {}) {
  const result = render(() => h(ColorWheel, { ...defaultProps, ...props }))
  const root = result.container.querySelector<HTMLElement>('.mantine-ColorWheel-root')!
  mockRect(root)
  return {
    ...result,
    root,
    slider: () => result.container.querySelector<HTMLElement>('[role="slider"]')!,
  }
}

describe('@mantine-vue/core/ColorWheel', () => {
  tests.itSupportsSystemProps({
    component: ColorWheel,
    props: defaultProps,
    varsResolver: true,
    size: false,
    displayName: 'ColorWheel',
    stylesApiSelectors: ['root', 'thumb'],
  })

  it('sets slider aria attributes based on the value', () => {
    const thumb = renderWheel({ modelValue: 120 }).slider()
    expect(thumb.getAttribute('aria-valuenow')).toBe('120')
    expect(thumb.getAttribute('aria-valuemin')).toBe('0')
    expect(thumb.getAttribute('aria-valuemax')).toBe('360')
    expect(thumb.getAttribute('aria-valuetext')).toBe('120°')
  })

  it('renders hidden input with correct name and value', () => {
    const { container } = renderWheel({ modelValue: 120, name: 'test-name' })
    const input = container.querySelector('input[type="hidden"]')!
    expect(input.getAttribute('name')).toBe('test-name')
    expect((input as HTMLInputElement).value).toBe('120')
  })

  it('sets thumb tabindex to -1 when disabled', () => {
    expect(renderWheel({ disabled: true }).slider().getAttribute('tabindex')).toBe('-1')
  })

  it('changes value with the keyboard', async () => {
    const onChange = vi.fn()
    const onChangeEnd = vi.fn()
    const onUpdate = vi.fn()
    const view = renderWheel({
      modelValue: 100,
      onChange,
      'onChange-end': onChangeEnd,
      'onUpdate:modelValue': onUpdate,
    })

    await fireEvent.keyDown(view.slider(), { key: 'ArrowRight' })
    expect(onChange).toHaveBeenLastCalledWith(101)
    expect(onUpdate).toHaveBeenLastCalledWith(101)
    expect(onChangeEnd).toHaveBeenLastCalledWith(101)
  })

  it('does not fire change callbacks for unsupported keys', async () => {
    const onChange = vi.fn()
    const onChangeEnd = vi.fn()
    const view = renderWheel({ modelValue: 100, onChange, 'onChange-end': onChangeEnd })

    await fireEvent.keyDown(view.slider(), { key: 'Tab' })
    await fireEvent.keyDown(view.slider(), { key: 'a' })
    expect(onChange).not.toHaveBeenCalled()
    expect(onChangeEnd).not.toHaveBeenCalled()
  })

  it('rounds pointer value to the nearest step', async () => {
    const onChange = vi.fn()
    const view = renderWheel({ step: 30, onChange })

    await fireEvent.mouseDown(view.root, pointAt(46))
    await fireEvent.mouseUp(document as any, pointAt(46))
    expect(onChange).toHaveBeenLastCalledWith(60)
  })

  it('removes document listeners when unmounted during a drag', async () => {
    const onChange = vi.fn()
    const onChangeEnd = vi.fn()
    const onScrubEnd = vi.fn()
    const view = renderWheel({ onChange, 'onChange-end': onChangeEnd, 'onScrub-end': onScrubEnd })

    await fireEvent.mouseDown(view.root, pointAt(40))
    mouseMove(document, pointAt(50))
    view.unmount()
    onChange.mockClear()
    mouseMove(document, pointAt(55))
    document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, ...pointAt(60) }))

    expect(onChange).not.toHaveBeenCalled()
    expect(onChangeEnd).not.toHaveBeenCalled()
    expect(onScrubEnd).not.toHaveBeenCalled()
  })

  it('uses the latest props during a drag', async () => {
    const onChange = vi.fn()
    const onChangeEnd = vi.fn()
    const view = renderWheel({ onChange, 'onChange-end': onChangeEnd })

    await fireEvent.mouseDown(view.root, pointAt(40))
    expect(onChange).toHaveBeenLastCalledWith(40)

    await view.rerender(() =>
      h(ColorWheel, { ...defaultProps, onChange, 'onChange-end': onChangeEnd, disabled: true }),
    )
    onChange.mockClear()
    mouseMove(document, pointAt(90))
    await fireEvent.mouseUp(document as any, pointAt(90))

    expect(onChange).not.toHaveBeenCalled()
    expect(onChangeEnd).not.toHaveBeenCalled()
  })

  it('forwards aria-labelledby and aria-describedby to the slider element', () => {
    const { container } = render(() =>
      h(ColorWheel, { 'aria-labelledby': 'wheel-label', 'aria-describedby': 'wheel-description' }),
    )
    const slider = container.querySelector('[role="slider"]')!
    expect(slider.getAttribute('aria-labelledby')).toBe('wheel-label')
    expect(slider.getAttribute('aria-describedby')).toBe('wheel-description')
    expect(
      container.querySelector('.mantine-ColorWheel-root')!.hasAttribute('aria-labelledby'),
    ).toBe(false)
  })

  it('wraps keyboard values for steps that do not divide 360', async () => {
    const onChange = vi.fn()
    const view = renderWheel({ modelValue: 0, step: 7, onChange })

    await fireEvent.keyDown(view.slider(), { key: 'ArrowLeft' })
    expect(onChange).toHaveBeenLastCalledWith(357)

    await fireEvent.keyDown(view.slider(), { key: 'End' })
    expect(onChange).toHaveBeenLastCalledWith(357)

    await view.rerender(() =>
      h(ColorWheel, { ...defaultProps, modelValue: 357, step: 7, onChange }),
    )
    await fireEvent.keyDown(view.slider(), { key: 'ArrowRight' })
    expect(onChange).toHaveBeenLastCalledWith(0)

    await fireEvent.keyDown(view.slider(), { key: 'ArrowLeft' })
    expect(onChange).toHaveBeenLastCalledWith(350)
  })

  it('focuses the slider element on mousedown without scrolling', async ({ onTestFinished }) => {
    const onMousedown = vi.fn()
    const view = renderWheel({ onMousedown })
    const focus = vi.spyOn(view.slider(), 'focus')
    onTestFinished(() => focus.mockRestore())
    // Vue ignores bubbling events stamped by capture in the listener's mount millisecond.
    await new Promise((resolve) => requestAnimationFrame(resolve))
    await fireEvent.mouseDown(view.root, pointAt(90))
    await fireEvent.mouseUp(document as any, pointAt(90))
    expect(document.activeElement).toBe(view.slider())
    expect(onMousedown).toHaveBeenCalledTimes(1)
    expect(focus).toHaveBeenCalledWith(expect.objectContaining({ preventScroll: true }))
  })

  it('does not focus the slider element on mousedown when disabled', async () => {
    const view = renderWheel({ disabled: true })
    await fireEvent.mouseDown(view.root, pointAt(90))
    await fireEvent.mouseUp(document as any, pointAt(90))
    expect(document.activeElement).not.toBe(view.slider())
  })
})
