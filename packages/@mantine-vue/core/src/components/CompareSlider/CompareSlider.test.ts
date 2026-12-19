import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { fireEvent, render, tests } from '@mantine-vue-tests/core'
import { CompareSlider } from './index'

const slots = {
  before: () => h('div', 'Before'),
  after: () => h('div', 'After'),
}

const defaultProps = { 'aria-label': 'Test compare slider' }

function renderSlider(props: Record<string, any> = {}) {
  const result = render(() => h(CompareSlider, { ...defaultProps, ...props }, slots))
  return {
    ...result,
    handle: () => result.container.querySelector<HTMLElement>('[role="slider"]')!,
    text: (value: string) =>
      Array.from(result.container.querySelectorAll('div')).find(
        (node) => node.textContent === value && node.children.length === 0,
      )!,
  }
}

describe('@mantine-vue/core/CompareSlider', () => {
  tests.itSupportsSystemProps({
    component: CompareSlider,
    props: defaultProps,
    slots,
    size: false,
    displayName: 'CompareSlider',
    stylesApiSelectors: ['root', 'before', 'after', 'divider', 'handle'],
  })

  it('renders before and after content', () => {
    const { container } = renderSlider()
    expect(container.textContent).toContain('Before')
    expect(container.textContent).toContain('After')
  })

  it('sets slider aria attributes based on the position', () => {
    const handle = renderSlider({ position: 40 }).handle()
    expect(handle.getAttribute('aria-valuenow')).toBe('40')
    expect(handle.getAttribute('aria-valuemin')).toBe('0')
    expect(handle.getAttribute('aria-valuemax')).toBe('100')
    expect(handle.getAttribute('aria-valuetext')).toBe('40%')
    expect(handle.getAttribute('aria-orientation')).toBe('horizontal')
    expect(handle.getAttribute('aria-label')).toBe('Test compare slider')
  })

  it('does not set the accessible name on the root element', () => {
    const { container } = renderSlider()
    expect(container.querySelector('.mantine-CompareSlider-root')!.hasAttribute('aria-label')).toBe(
      false,
    )
  })

  it('sets aria-orientation based on the orientation prop', () => {
    expect(
      renderSlider({ orientation: 'vertical' }).handle().getAttribute('aria-orientation'),
    ).toBe('vertical')
  })

  it('forwards aria-labelledby and aria-describedby to the slider handle', () => {
    const handle = renderSlider({
      'aria-labelledby': 'label-id',
      'aria-describedby': 'description-id',
    }).handle()
    expect(handle.getAttribute('aria-labelledby')).toBe('label-id')
    expect(handle.getAttribute('aria-describedby')).toBe('description-id')
  })

  it('sets handle tabindex to -1 when disabled', () => {
    expect(renderSlider({ disabled: true }).handle().getAttribute('tabindex')).toBe('-1')
  })

  it('changes position with the keyboard', async () => {
    const onPositionChange = vi.fn()
    const handle = renderSlider({ position: 50, onPositionChange }).handle()

    await fireEvent.keyDown(handle, { key: 'ArrowRight' })
    expect(onPositionChange).toHaveBeenLastCalledWith(55)

    await fireEvent.keyDown(handle, { key: 'ArrowLeft' })
    expect(onPositionChange).toHaveBeenLastCalledWith(45)
  })

  it('supports v-model:position', async () => {
    const onUpdate = vi.fn()
    const handle = renderSlider({ position: 50, 'onUpdate:position': onUpdate }).handle()
    await fireEvent.keyDown(handle, { key: 'End' })
    expect(onUpdate).toHaveBeenLastCalledWith(100)
  })

  it('updates the uncontrolled position from defaultPosition', async () => {
    const view = renderSlider({ defaultPosition: 30 })
    expect(view.handle().getAttribute('aria-valuenow')).toBe('30')
    await fireEvent.keyDown(view.handle(), { key: 'ArrowRight' })
    expect(view.handle().getAttribute('aria-valuenow')).toBe('35')
    expect(
      (
        view.container.querySelector('.mantine-CompareSlider-root') as HTMLElement
      ).style.getPropertyValue('--compare-position'),
    ).toBe('35%')
  })

  it('respects keyboardStep', async () => {
    const onPositionChange = vi.fn()
    const handle = renderSlider({ position: 50, keyboardStep: 20, onPositionChange }).handle()
    await fireEvent.keyDown(handle, { key: 'ArrowRight' })
    expect(onPositionChange).toHaveBeenLastCalledWith(70)
  })

  it('sets position to 0 with Home and to 100 with End', async () => {
    const onPositionChange = vi.fn()
    const handle = renderSlider({ position: 40, onPositionChange }).handle()

    await fireEvent.keyDown(handle, { key: 'Home' })
    expect(onPositionChange).toHaveBeenLastCalledWith(0)

    await fireEvent.keyDown(handle, { key: 'End' })
    expect(onPositionChange).toHaveBeenLastCalledWith(100)
  })

  it('clamps position within the 0-100 range', async () => {
    const onPositionChange = vi.fn()
    const view = renderSlider({ position: 0, onPositionChange })
    await fireEvent.keyDown(view.handle(), { key: 'ArrowLeft' })
    expect(onPositionChange).toHaveBeenLastCalledWith(0)

    await view.rerender(() =>
      h(CompareSlider, { ...defaultProps, position: 100, onPositionChange }, slots),
    )
    await fireEvent.keyDown(view.handle(), { key: 'ArrowRight' })
    expect(onPositionChange).toHaveBeenLastCalledWith(100)
  })

  it('inverts arrow keys direction for vertical orientation', async () => {
    const onPositionChange = vi.fn()
    const handle = renderSlider({
      orientation: 'vertical',
      position: 50,
      onPositionChange,
    }).handle()

    await fireEvent.keyDown(handle, { key: 'ArrowDown' })
    expect(onPositionChange).toHaveBeenLastCalledWith(55)

    await fireEvent.keyDown(handle, { key: 'ArrowUp' })
    expect(onPositionChange).toHaveBeenLastCalledWith(45)
  })

  it('does not change position for unsupported keys', async () => {
    const onPositionChange = vi.fn()
    const handle = renderSlider({ position: 50, onPositionChange }).handle()
    await fireEvent.keyDown(handle, { key: 'Tab' })
    await fireEvent.keyDown(handle, { key: 'a' })
    expect(onPositionChange).not.toHaveBeenCalled()
  })

  it('does not change position with the keyboard when disabled', async () => {
    const onPositionChange = vi.fn()
    const handle = renderSlider({ position: 50, disabled: true, onPositionChange }).handle()
    await fireEvent.keyDown(handle, { key: 'ArrowRight' })
    expect(onPositionChange).not.toHaveBeenCalled()
  })

  it('forwards mousemove listeners passed via attributes', async () => {
    const onMousemove = vi.fn()
    const { container } = renderSlider({ changePositionOnHover: true, onMousemove })
    await fireEvent.dispatch(
      container.querySelector('.mantine-CompareSlider-root')!,
      new MouseEvent('mousemove', { bubbles: true }),
    )
    expect(onMousemove).toHaveBeenCalled()
  })

  it('follows the pointer on hover when changePositionOnHover is set', async () => {
    const onPositionChange = vi.fn()
    const { container } = renderSlider({ changePositionOnHover: true, onPositionChange })
    const root = container.querySelector('.mantine-CompareSlider-root')!
    root.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 100 }) as DOMRect
    await fireEvent.dispatch(
      root,
      new MouseEvent('mousemove', { bubbles: true, clientX: 50, clientY: 10 }),
    )
    expect(onPositionChange).toHaveBeenLastCalledWith(25)
  })

  it('hides the handle when withHandle is false but keeps it focusable', () => {
    const handle = renderSlider({ withHandle: false }).handle()
    expect(handle.hasAttribute('data-hidden')).toBe(true)
    expect(handle.getAttribute('tabindex')).toBe('0')
  })

  it('renders custom handle content from the handle slot', () => {
    const { container } = render(() =>
      h(CompareSlider, defaultProps, { ...slots, handle: () => h('span', 'custom') }),
    )
    const handle = container.querySelector('[role="slider"]')!
    expect(handle.hasAttribute('data-custom')).toBe(true)
    expect(handle.textContent).toBe('custom')
  })

  it('focuses the slider handle on mousedown on the root without scrolling', async () => {
    const onMousedown = vi.fn()
    const focus = vi.spyOn(HTMLElement.prototype, 'focus')
    const view = renderSlider({ onMousedown })
    await fireEvent.mouseDown(view.text('Before'))
    expect(document.activeElement).toBe(view.handle())
    expect(onMousedown).toHaveBeenCalledTimes(1)
    expect(focus).toHaveBeenCalledWith(expect.objectContaining({ preventScroll: true }))
    focus.mockRestore()
  })

  it('focuses the slider handle on touchstart on the root', async () => {
    const view = renderSlider()
    await fireEvent.dispatch(view.text('After'), new Event('touchstart', { bubbles: true }))
    expect(document.activeElement).toBe(view.handle())
  })

  it('focuses the hidden slider handle on mousedown when withHandle is false', async () => {
    const view = renderSlider({ withHandle: false })
    await fireEvent.mouseDown(view.text('Before'))
    expect(document.activeElement).toBe(view.handle())
  })

  it('does not focus the slider handle on mousedown when disabled', async () => {
    const view = renderSlider({ disabled: true })
    await fireEvent.mouseDown(view.text('Before'))
    expect(document.activeElement).not.toBe(view.handle())
  })
})
