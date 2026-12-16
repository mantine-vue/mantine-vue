import { fireEvent, getByRole, getByText, render, tests } from '@mantine-vue-tests/core'
import type { SetFloatingWindowPosition } from '@mantine-vue/hooks'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { FloatingWindow } from './FloatingWindow'

const dimensions = {
  initialWidth: 200,
  minWidth: 100,
  maxWidth: 400,
  initialHeight: 150,
  minHeight: 80,
  maxHeight: 300,
}

// jsdom does not lay out elements, so `getBoundingClientRect` is mocked to
// reflect the sizes that the component assigns to the root element
function mockRootSize(width: number, height: number) {
  return vi
    .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
    .mockImplementation(function (this: HTMLElement) {
      return {
        width: parseFloat(this.style.width) || width,
        height: parseFloat(this.style.height) || height,
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        x: 0,
        y: 0,
      } as any
    })
}

const handleSlot = () => h(FloatingWindow.ResizeHandle, null, () => h('div', 'handle'))

function renderWindow(props: Record<string, any> = {}, extra: () => any = () => null) {
  return render(() => h(FloatingWindow, props, () => [extra(), handleSlot()]))
}

/** Renders inside `MantineProvider` and returns the Vue Test Utils wrapper. */
const withProvider = (ui: () => any) => render(ui).wrapper

const separator = () => getByRole('separator')

const documentEvent = async (type: string, init: MouseEventInit = {}) => {
  document.dispatchEvent(new MouseEvent(type, { bubbles: true, ...init }))
  await nextTick()
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('@mantine-vue/core/FloatingWindow', () => {
  tests.itSupportsSystemProps({
    component: FloatingWindow,
    props: {},
    polymorphic: true,
    children: true,
    styleProps: false, // some style props are overridden internally
    displayName: 'FloatingWindow',
    stylesApiSelectors: ['root'],
  })

  it('renders ResizeHandle with correct ARIA attributes', () => {
    renderWindow({ dimensions: { initialWidth: 200, minWidth: 100, maxWidth: 400 } })

    const handle = separator()
    expect(handle.getAttribute('aria-valuenow')).toBe('200')
    expect(handle.getAttribute('aria-valuemin')).toBe('100')
    expect(handle.getAttribute('aria-valuemax')).toBe('400')
    expect(handle.getAttribute('tabindex')).toBe('0')
  })

  it('renders ResizeHandle children', () => {
    render(() =>
      h(FloatingWindow, { dimensions: { initialWidth: 200 } }, () =>
        h(FloatingWindow.ResizeHandle, null, () =>
          h('div', { 'data-testid': 'handle-content' }, 'grip'),
        ),
      ),
    )

    expect(document.querySelector('[data-testid="handle-content"]')).not.toBeNull()
  })

  it('updates aria-valuenow on Home/End keyboard events', async () => {
    mockRootSize(200, 150)
    renderWindow({
      dimensions: { initialWidth: 200, minWidth: 100, maxWidth: 400 },
      withinPortal: false,
    })

    const handle = separator()

    await fireEvent.keyDown(handle, { key: 'End' })
    expect(handle.getAttribute('aria-valuenow')).toBe('400')

    await fireEvent.keyDown(handle, { key: 'Home' })
    expect(handle.getAttribute('aria-valuenow')).toBe('100')
  })

  it('supports height dimensions', () => {
    renderWindow({
      dimensions: { initialWidth: 200, initialHeight: 150, minHeight: 80, maxHeight: 300 },
    })

    expect(separator()).toBeTruthy()
  })

  it('calls onResizeStart and onResizeEnd when the handle is dragged', async () => {
    const onResizeStart = vi.fn()
    const onResizeEnd = vi.fn()
    renderWindow({ dimensions, onResizeStart, onResizeEnd, withinPortal: false })

    await fireEvent.mouseDown(separator(), { button: 0, clientX: 0, clientY: 0 })
    expect(onResizeStart).toHaveBeenCalledTimes(1)
    expect(onResizeEnd).not.toHaveBeenCalled()

    await documentEvent('mouseup')
    expect(onResizeEnd).toHaveBeenCalledTimes(1)
  })

  it('does not call resize callbacks for non-left mouse button', async () => {
    const onResizeStart = vi.fn()
    const onResizeEnd = vi.fn()
    renderWindow({ dimensions, onResizeStart, onResizeEnd, withinPortal: false })

    await fireEvent.mouseDown(separator(), { button: 1 })
    await documentEvent('mouseup')

    expect(onResizeStart).not.toHaveBeenCalled()
    expect(onResizeEnd).not.toHaveBeenCalled()
  })

  it('calls onSizeChange with clamped dimensions while resizing', async () => {
    const onSizeChange = vi.fn()
    mockRootSize(200, 150)
    renderWindow({ dimensions, onSizeChange, withinPortal: false })

    await fireEvent.mouseDown(separator(), { button: 0, clientX: 0, clientY: 0 })
    await documentEvent('mousemove', { clientX: 50, clientY: 40 })
    expect(onSizeChange).toHaveBeenLastCalledWith({ width: 250, height: 190 })

    await documentEvent('mousemove', { clientX: 1000, clientY: 1000 })
    expect(onSizeChange).toHaveBeenLastCalledWith({ width: 400, height: 300 })

    await documentEvent('mousemove', { clientX: -1000, clientY: -1000 })
    expect(onSizeChange).toHaveBeenLastCalledWith({ width: 100, height: 80 })

    await documentEvent('mouseup')
  })

  it('measures the axis that is not resizable after the resize is applied', async () => {
    const onSizeChange = vi.fn()
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        const width = parseFloat(this.style.width) || 200
        return { width, height: width < 200 ? 300 : 100, top: 0, left: 0 } as any
      },
    )

    renderWindow({
      dimensions: { initialWidth: 200, minWidth: 100, maxWidth: 400 },
      onSizeChange,
      withinPortal: false,
    })

    await fireEvent.mouseDown(separator(), { button: 0, clientX: 0, clientY: 0 })
    await documentEvent('mousemove', { clientX: -50, clientY: 0 })

    expect(onSizeChange).toHaveBeenLastCalledWith({ width: 150, height: 300 })

    await documentEvent('mouseup')
  })

  it('calls onSizeChange on keyboard resize', async () => {
    const onSizeChange = vi.fn()
    mockRootSize(200, 150)
    renderWindow({ dimensions, onSizeChange, withinPortal: false })

    const handle = separator()

    await fireEvent.keyDown(handle, { key: 'ArrowRight' })
    expect(onSizeChange).toHaveBeenLastCalledWith({ width: 210, height: 150 })

    await fireEvent.keyDown(handle, { key: 'ArrowDown' })
    expect(onSizeChange).toHaveBeenLastCalledWith({ width: 210, height: 160 })

    await fireEvent.keyDown(handle, { key: 'End' })
    expect(onSizeChange).toHaveBeenLastCalledWith({ width: 400, height: 300 })

    onSizeChange.mockClear()
    await fireEvent.keyDown(handle, { key: 'Enter' })
    expect(onSizeChange).not.toHaveBeenCalled()
  })

  it('does not call resize callbacks when dimensions are not configured', async () => {
    const onSizeChange = vi.fn()
    const onResizeStart = vi.fn()
    const onResizeEnd = vi.fn()
    renderWindow({ onSizeChange, onResizeStart, onResizeEnd, withinPortal: false })

    const handle = separator()
    await fireEvent.mouseDown(handle, { button: 0, clientX: 0, clientY: 0 })
    await documentEvent('mousemove', { clientX: 50, clientY: 40 })
    await fireEvent.keyDown(handle, { key: 'ArrowRight' })
    await documentEvent('mouseup')

    expect(onSizeChange).not.toHaveBeenCalled()
    expect(onResizeStart).not.toHaveBeenCalled()
    expect(onResizeEnd).not.toHaveBeenCalled()
  })

  it('keeps resizing when onSizeChange triggers a state update', async () => {
    mockRootSize(200, 150)
    const size = ref({ width: 0, height: 0 })
    renderWindow(
      {
        dimensions: { initialWidth: 200, initialHeight: 150 },
        onSizeChange: (value: { width: number; height: number }) => (size.value = value),
        withinPortal: false,
      },
      () => h('span', { 'data-testid': 'size' }, `${size.value.width}x${size.value.height}`),
    )

    const sizeText = () => document.querySelector('[data-testid="size"]')!.textContent

    await fireEvent.mouseDown(separator(), { button: 0, clientX: 0, clientY: 0 })
    await documentEvent('mousemove', { clientX: 10, clientY: 10 })
    expect(sizeText()).toBe('210x160')

    await documentEvent('mousemove', { clientX: 80, clientY: 90 })
    expect(sizeText()).toBe('280x240')

    await documentEvent('mouseup')
  })

  it('calls the latest resize callbacks after a re-render', async () => {
    const first = vi.fn()
    const second = vi.fn()
    const swapped = ref(false)

    render(() => [
      h('button', { type: 'button', onClick: () => (swapped.value = true) }, 'swap'),
      h(
        FloatingWindow,
        { dimensions, onResizeStart: swapped.value ? second : first, withinPortal: false },
        () => handleSlot(),
      ),
    ])

    await fireEvent.click(getByText('swap'))
    await fireEvent.mouseDown(separator(), { button: 0, clientX: 0, clientY: 0 })
    await documentEvent('mouseup')

    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledTimes(1)
  })

  it('keeps aria-valuenow in sync with the resized width after a re-render', async () => {
    mockRootSize(200, 150)
    const size = ref({ width: 0, height: 0 })
    renderWindow({
      dimensions,
      onSizeChange: (value: { width: number; height: number }) => (size.value = value),
      withinPortal: false,
    })

    const handle = separator()
    expect(handle.getAttribute('aria-valuenow')).toBe('200')

    await fireEvent.keyDown(handle, { key: 'ArrowRight' })
    expect(handle.getAttribute('aria-valuenow')).toBe('210')
  })

  it('finishes an active resize on unmount', async () => {
    const onResizeEnd = vi.fn()
    const { unmount } = renderWindow({ dimensions, onResizeEnd, withinPortal: false })

    await fireEvent.mouseDown(separator(), { button: 0, clientX: 0, clientY: 0 })
    expect(document.body.style.userSelect).toBe('none')

    unmount()

    expect(onResizeEnd).toHaveBeenCalledTimes(1)
    expect(document.body.style.userSelect).toBe('')
  })

  it('does not reset aria-valuenow to the initial width when dimension bounds change', async () => {
    mockRootSize(200, 150)
    const maxWidth = ref(400)

    render(() => [
      h('button', { type: 'button', onClick: () => (maxWidth.value = 600) }, 'widen'),
      h(
        FloatingWindow,
        { dimensions: { ...dimensions, maxWidth: maxWidth.value }, withinPortal: false },
        () => handleSlot(),
      ),
    ])

    const handle = separator()
    await fireEvent.keyDown(handle, { key: 'ArrowRight' })
    expect(handle.getAttribute('aria-valuenow')).toBe('210')

    await fireEvent.click(getByText('widen'))

    expect(handle.getAttribute('aria-valuenow')).toBe('210')
    expect(handle.getAttribute('aria-valuemax')).toBe('600')
  })

  it('removes aria-valuenow when width resizing is no longer configured', async () => {
    mockRootSize(200, 150)
    const widthEnabled = ref(true)

    render(() => [
      h('button', { type: 'button', onClick: () => (widthEnabled.value = false) }, 'disable width'),
      h(
        FloatingWindow,
        {
          dimensions: widthEnabled.value
            ? dimensions
            : { initialHeight: 150, minHeight: 80, maxHeight: 300 },
          withinPortal: false,
        },
        () => handleSlot(),
      ),
    ])

    const handle = separator()
    await fireEvent.keyDown(handle, { key: 'ArrowRight' })
    expect(handle.getAttribute('aria-valuenow')).toBe('210')

    await fireEvent.click(getByText('disable width'))
    expect(handle.hasAttribute('aria-valuenow')).toBe(false)
  })

  it('finishes an active resize on touchcancel', async () => {
    const onResizeEnd = vi.fn()
    renderWindow({ dimensions, onResizeEnd, withinPortal: false })

    const touchStart = new Event('touchstart', { bubbles: true }) as any
    touchStart.touches = [{ clientX: 0, clientY: 0 }]
    await fireEvent.dispatch(separator(), touchStart)
    expect(document.body.style.userSelect).toBe('none')

    document.dispatchEvent(new Event('touchcancel', { bubbles: true }))
    await nextTick()

    expect(onResizeEnd).toHaveBeenCalledTimes(1)
    expect(document.body.style.userSelect).toBe('')
  })

  it('keeps dragging when onPositionChange triggers a state update', async () => {
    const pos = ref({ x: 0, y: 0 })
    render(() =>
      h(
        FloatingWindow,
        {
          withinPortal: false,
          onPositionChange: (value: { x: number; y: number }) => (pos.value = value),
          'data-testid': 'window',
        },
        () => h('span', { 'data-testid': 'position' }, `${pos.value.x},${pos.value.y}`),
      ),
    )

    const position = () => document.querySelector('[data-testid="position"]')!.textContent

    await fireEvent.mouseDown(document.querySelector('[data-testid="window"]')!, {
      button: 0,
      clientX: 0,
      clientY: 0,
    })
    await documentEvent('mousemove', { clientX: 50, clientY: 60 })
    expect(position()).toBe('50,60')

    await documentEvent('mousemove', { clientX: 120, clientY: 140 })
    expect(position()).toBe('120,140')

    await documentEvent('mouseup')
  })

  it('throws error when ResizeHandle is used outside FloatingWindow', () => {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(() => render(() => handleSlot())).toThrow(
      'FloatingWindow.ResizeHandle must be used within FloatingWindow',
    )
    spy.mockRestore()
  })

  it('exposes ResizeHandle as a static property', () => {
    expect(FloatingWindow.ResizeHandle).toBeDefined()
  })

  it('applies initial position and exposes imperative positioning', async () => {
    const setPosition = ref<SetFloatingWindowPosition | null>(null)
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 100,
      height: 80,
    } as DOMRect)
    const wrapper = withProvider(() =>
      h(
        FloatingWindow,
        {
          withinPortal: false,
          initialPosition: { left: 20, top: 30 },
          setPositionRef: setPosition,
          zIndex: 450,
        },
        () => 'Floating content',
      ),
    )
    await nextTick()
    const root = wrapper.find('.mantine-FloatingWindow-root')

    expect(root.text()).toBe('Floating content')
    expect(root.attributes('style')).toContain('left: 20px')
    expect(root.attributes('style')).toContain('top: 30px')
    expect(root.attributes('style')).toContain('--floating-window-z-index: 450')

    setPosition.value?.({ left: 70, top: 90 })
    expect(root.attributes('style')).toContain('left: 70px')
    expect(root.attributes('style')).toContain('top: 90px')
  })

  it('drags from the configured handle and respects axis', async () => {
    const onDragStart = vi.fn()
    const onDragEnd = vi.fn()
    const onPositionChange = vi.fn()
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      left: 10,
      top: 20,
      width: 100,
      height: 80,
    } as DOMRect)
    const wrapper = withProvider(() =>
      h(
        FloatingWindow,
        {
          withinPortal: false,
          constrainToViewport: false,
          dragHandleSelector: '[data-handle]',
          excludeDragHandleSelector: 'button',
          axis: 'x',
          onDragStart,
          onDragEnd,
          onPositionChange,
        },
        () => h('div', { 'data-handle': '' }, [h('span', 'Drag'), h('button', 'Ignore')]),
      ),
    )
    const handle = wrapper.find('[data-handle]')
    await handle.trigger('mousedown', { button: 0, clientX: 20, clientY: 30 })
    document.dispatchEvent(
      new MouseEvent('mousemove', { clientX: 80, clientY: 100, bubbles: true }),
    )
    document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))

    expect(onDragStart).toHaveBeenCalledOnce()
    expect(onPositionChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ x: 70, y: expect.any(Number) }),
    )
    expect(onDragEnd).toHaveBeenCalledOnce()

    await wrapper.find('button').trigger('mousedown', { button: 0, clientX: 20, clientY: 30 })
    expect(onDragStart).toHaveBeenCalledOnce()
  })
})
