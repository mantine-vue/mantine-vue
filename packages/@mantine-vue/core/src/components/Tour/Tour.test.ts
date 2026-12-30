import {
  fireEvent,
  flush,
  getByLabelText,
  getByRole,
  getByText,
  queryAllByLabelText,
  queryAllByRole,
  queryAllByText,
  render,
  userEvent,
  type Renderable,
} from '@mantine-vue-tests/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { DirectionProvider } from '../../core'
import { Select } from '../Select'
import { Tour } from './Tour'

const steps = () => [
  h(Tour.Step, { target: '#target-1', title: 'Step 1 Title' }, () => 'Step 1 Content'),
  h(Tour.Step, { target: '#target-2', title: 'Step 2 Title' }, () => 'Step 2 Content'),
  h(Tour.Step, { target: '#target-3', title: 'Step 3 Title' }, () => 'Step 3 Content'),
]

/** An active `Tour` over the default steps, without the overlay. */
const defaultTour = (props: Record<string, any> = {}) =>
  h(Tour, { active: true, withOverlay: false, ...props }, steps)

function createRect(rect: Partial<DOMRect>) {
  return {
    top: 0,
    left: 0,
    width: 0,
    height: 0,
    right: 0,
    bottom: 0,
    x: 0,
    y: 0,
    toJSON: () => {},
    ...rect,
  } as DOMRect
}

function stubRect(element: HTMLElement, rect: Partial<DOMRect>) {
  return vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(createRect(rect))
}

const visibleRect = { top: 100, left: 100, width: 50, height: 20 }

/** Waits `ms` and lets Vue and floating-ui settle. */
async function wait(ms = 0) {
  await new Promise((resolve) => setTimeout(resolve, ms))
  await flush()
}

/** Renders and lets the async positioning settle. */
async function renderTour(ui: Renderable, env?: 'default' | 'test') {
  const result = render(ui, undefined, env ? { env } : undefined)
  await wait()
  return result
}

async function rerenderTour(
  result: { rerender: (ui: Renderable) => Promise<void> },
  ui: Renderable,
) {
  await result.rerender(ui)
  await wait()
}

/** Presses a key on the focused element. */
const press = (key: string) => userEvent.keyboard(document.activeElement ?? document.body, key)

/**
 * Tab press that a focus trap can intercept: the Tab keydown goes to the
 * focused element first, and focus moves only when nothing prevented it.
 */
async function tab({ shift = false }: { shift?: boolean } = {}) {
  const active = (document.activeElement ?? document.body) as HTMLElement
  const event = new KeyboardEvent('keydown', {
    key: 'Tab',
    code: 'Tab',
    shiftKey: shift,
    bubbles: true,
    cancelable: true,
  })
  active.dispatchEvent(event)
  if (!event.defaultPrevented) {
    const focusable = Array.from(
      document.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), [tabindex]',
      ),
    ).filter((element) => element.tabIndex >= 0 && !element.closest('[aria-hidden="true"]'))
    const index = focusable.indexOf(active)
    focusable[(index + (shift ? -1 : 1) + focusable.length) % focusable.length]?.focus()
  }
  await flush()
}

const dialog = () => getByRole('dialog')
const hasText = (text: string) => queryAllByText(text).length > 0
const contains = (element: Element, child: Element | null) => !!child && element.contains(child)

describe('@mantine-vue/core/Tour', () => {
  let container: HTMLDivElement

  beforeEach(() => {
    // jsdom has no scrollIntoView.
    HTMLElement.prototype.scrollIntoView = () => {}
    container = document.createElement('div')
    for (let i = 1; i <= 3; i++) {
      const button = document.createElement('button')
      button.id = `target-${i}`
      button.textContent = `Target ${i}`
      container.appendChild(button)
    }
    document.body.appendChild(container)
  })

  afterEach(() => {
    container.remove()
    vi.restoreAllMocks()
  })

  it('renders nothing when active is false', async () => {
    await renderTour(() => defaultTour({ active: false }))
    expect(hasText('Step 1 Title')).toBe(false)
  })

  it('does not observe the first step target while inactive', async () => {
    const target = document.getElementById('target-1')!
    const getBoundingClientRect = vi.spyOn(target, 'getBoundingClientRect')
    const addEventListener = vi.spyOn(window, 'addEventListener')

    await renderTour(() => defaultTour({ active: false }))

    expect(getBoundingClientRect).not.toHaveBeenCalled()
    expect(addEventListener.mock.calls.filter(([type]) => type === 'scroll')).toHaveLength(0)
  })

  it('renders tooltip when active is true', async () => {
    await renderTour(() => defaultTour())
    expect(getByText('Step 1 Title')).toBeTruthy()
  })

  it('does not trigger Vue warnings while positioning the tooltip', async () => {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const result = await renderTour(() => defaultTour({ step: 0 }))

    await rerenderTour(result, () => defaultTour({ step: 1 }))

    expect(spy).not.toHaveBeenCalled()
  })

  it('displays current step title and content', async () => {
    await renderTour(() => defaultTour())
    expect(getByText('Step 1 Title')).toBeTruthy()
    expect(getByText('Step 1 Content')).toBeTruthy()
  })

  it('displays correct step when step prop changes', async () => {
    const result = await renderTour(() => defaultTour({ step: 0 }))
    const tooltip = getByText('Step 1 Title').parentElement
    expect(getByText('Step 1 Title')).toBeTruthy()

    await rerenderTour(result, () => defaultTour({ step: 1 }))
    expect(getByText('Step 2 Title')).toBeTruthy()
    expect(getByText('Step 2 Title').parentElement).toBe(tooltip)
  })

  it('calls onStepChange when next button is clicked', async () => {
    const onStepChange = vi.fn()
    await renderTour(() => defaultTour({ step: 0, onStepChange }))

    await userEvent.click(getByText('Next'))
    expect(onStepChange).toHaveBeenCalledWith(1)
  })

  it('calls onStepChange when back button is clicked', async () => {
    const onStepChange = vi.fn()
    await renderTour(() => defaultTour({ step: 1, onStepChange }))

    await userEvent.click(getByText('Back'))
    expect(onStepChange).toHaveBeenCalledWith(0)
  })

  it('navigates between steps when uncontrolled', async () => {
    await renderTour(() => defaultTour({ defaultStep: 0 }))
    expect(getByText('Step 1 Title')).toBeTruthy()

    await userEvent.click(getByText('Next'))
    expect(getByText('Step 2 Title')).toBeTruthy()
    expect(hasText('Step 1 Title')).toBe(false)

    await userEvent.click(getByText('Back'))
    expect(getByText('Step 1 Title')).toBeTruthy()
  })

  it('does not render back button on first step', async () => {
    await renderTour(() => defaultTour({ step: 0 }))
    expect(hasText('Back')).toBe(false)
  })

  it('renders close label instead of next on last step', async () => {
    await renderTour(() => defaultTour({ step: 2 }))
    expect(hasText('Next')).toBe(false)
    expect(queryAllByText('Close').length).toBeGreaterThanOrEqual(1)
  })

  it('calls onClose when skip button is clicked', async () => {
    const onClose = vi.fn()
    await renderTour(() => defaultTour({ onClose }))

    await userEvent.click(getByText('Skip'))
    expect(onClose).toHaveBeenCalled()
  })

  it('hides close button when withCloseButton is false', async () => {
    await renderTour(() => defaultTour({ withCloseButton: false }))
    expect(queryAllByLabelText('Close')).toHaveLength(0)
  })

  it('displays step counter', async () => {
    await renderTour(() => defaultTour({ step: 1 }))
    expect(getByText('2 of 3')).toBeTruthy()
  })

  it('uses custom labels', async () => {
    await renderTour(() =>
      defaultTour({
        step: 1,
        labels: {
          skip: 'Saltar',
          back: 'Atrás',
          next: 'Siguiente',
          close: 'Cerrar',
          stepCounter: (current: number, total: number) => `${current} de ${total}`,
        },
      }),
    )
    expect(getByText('Saltar')).toBeTruthy()
    expect(getByText('Atrás')).toBeTruthy()
    expect(getByText('Siguiente')).toBeTruthy()
    expect(getByText('2 de 3')).toBeTruthy()
  })

  it('sets --tour-z-index and --tour-overlay-color variables on the root element', async () => {
    const { container: renderContainer } = await renderTour(() =>
      defaultTour({ zIndex: 321, overlayColor: 'rgb(1, 2, 3)' }),
    )
    const root = renderContainer.querySelector<HTMLElement>('.mantine-Tour-root')!
    expect(root.style.getPropertyValue('--tour-z-index')).toBe('321')
    expect(root.style.getPropertyValue('--tour-overlay-color')).toBe('rgb(1, 2, 3)')
  })

  it('exposes all compound components', () => {
    expect(Tour.Root).toBeDefined()
    expect(Tour.Step).toBeDefined()
    expect(Tour.Overlay).toBeDefined()
    expect(Tour.Tooltip).toBeDefined()
    expect(Tour.Title).toBeDefined()
    expect(Tour.Body).toBeDefined()
    expect(Tour.Navigation).toBeDefined()
    expect(Tour.Beacon).toBeDefined()
    expect(Tour.CloseButton).toBeDefined()
  })

  it('has correct component name', () => {
    expect((Tour as any).name).toBe('Tour')
  })

  it('sets --tour-color from color prop and passes color to the next button', async () => {
    const { container: renderContainer } = await renderTour(() => defaultTour({ color: 'teal' }))
    const root = renderContainer.querySelector<HTMLElement>('.mantine-Tour-root')!
    expect(root.style.getPropertyValue('--tour-color')).toBe('var(--mantine-color-teal-filled)')
    expect(getByRole('button', { name: 'Next' }).style.getPropertyValue('--button-bg')).toBe(
      'var(--mantine-color-teal-filled)',
    )
  })

  it('passes color from Tour.Root to the next button', async () => {
    await renderTour(() =>
      h(Tour.Root, { active: true, stepsCount: 2, color: 'teal', withOverlay: false }, () =>
        h(Tour.Tooltip, { mounted: true }, () => h(Tour.Navigation)),
      ),
    )
    expect(getByRole('button', { name: 'Next' }).style.getPropertyValue('--button-bg')).toBe(
      'var(--mantine-color-teal-filled)',
    )
  })

  it('resolves tooltipShadow and does not map spotlightRadius to the tooltip radius', async () => {
    const { container: renderContainer } = await renderTour(() =>
      defaultTour({ tooltipShadow: 'lg', spotlightRadius: 20, withOverlay: true }),
    )
    const root = renderContainer.querySelector<HTMLElement>('.mantine-Tour-root')!
    expect(root.style.getPropertyValue('--tour-tooltip-shadow')).toBe('var(--mantine-shadow-lg)')
    expect(root.style.getPropertyValue('--tour-tooltip-radius')).toBe('')
    expect(root.style.getPropertyValue('--tour-spotlight-radius')).toBe('')
    expect(
      renderContainer.querySelector<SVGRectElement>('svg[role="presentation"] > rect')!.style.fill,
    ).toBe('var(--tour-overlay-color)')
  })

  it('animates the tooltip position only while moving to another step target', async () => {
    // Fake timers: the move window is a 50ms timeout, which real time under load can outlast
    // before the assertion runs.
    vi.useFakeTimers()
    try {
      stubRect(document.getElementById('target-1')!, visibleRect)
      stubRect(document.getElementById('target-2')!, { ...visibleRect, top: 200 })
      const result = render(() =>
        defaultTour({ step: 0, stepTransitionDuration: 50, withOverlay: true }),
      )
      await vi.advanceTimersByTimeAsync(20)
      expect(dialog().style.transition).not.toContain('top')

      await result.rerender(() =>
        defaultTour({ step: 1, stepTransitionDuration: 50, withOverlay: true }),
      )
      await flush()
      expect(dialog().style.transition).toContain('top 50ms')

      await vi.advanceTimersByTimeAsync(49)
      expect(dialog().style.transition).toContain('top 50ms')

      await vi.advanceTimersByTimeAsync(1)
      await flush()
      expect(dialog().style.transition).not.toContain('top')
    } finally {
      vi.useRealTimers()
    }
  })

  it('does not animate the tooltip position when the next step target has to be scrolled into view', async () => {
    const nextTarget = document.getElementById('target-2')!
    stubRect(document.getElementById('target-1')!, visibleRect)
    stubRect(nextTarget, { ...visibleRect, top: window.innerHeight + 100 })
    nextTarget.scrollIntoView = vi.fn()

    const result = await renderTour(() =>
      defaultTour({ step: 0, stepTransitionDuration: 50, withOverlay: true }),
    )
    await wait(20)

    await rerenderTour(result, () =>
      defaultTour({ step: 1, stepTransitionDuration: 50, withOverlay: true }),
    )
    expect(nextTarget.scrollIntoView).toHaveBeenCalledTimes(1)
    expect(dialog().style.transition).not.toContain('top')
  })

  it('places the tooltip over the center of the target when position is center', async () => {
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1000)
    vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(800)
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(200)
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(100)
    stubRect(document.getElementById('target-1')!, {
      top: 250,
      left: 300,
      width: 400,
      height: 300,
      right: 700,
      bottom: 550,
    })

    await renderTour(() =>
      h(Tour, { active: true, withOverlay: false }, () =>
        h(Tour.Step, { target: '#target-1', position: 'center' }, () => 'Centered over target'),
      ),
    )
    await wait(20)

    const tooltip = dialog()
    expect(tooltip.hasAttribute('data-centered')).toBe(false)
    expect(tooltip.style.top).toBe('350px')
    expect(tooltip.style.left).toBe('400px')
  })

  it('keeps a centered tooltip inside the viewport when the target is near its edge', async () => {
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1000)
    vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(800)
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(200)
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(100)
    stubRect(document.getElementById('target-1')!, {
      top: 750,
      left: 300,
      width: 400,
      height: 32,
      right: 700,
      bottom: 782,
    })

    await renderTour(() =>
      h(Tour, { active: true, withOverlay: false, withScrollIntoView: false }, () =>
        h(Tour.Step, { target: '#target-1', position: 'center' }, () => 'Centered near the edge'),
      ),
    )
    await wait(20)

    const tooltip = dialog()
    expect(tooltip.style.top).toBe('692px')
    expect(tooltip.style.left).toBe('400px')
  })

  it('keeps the tooltip inside the viewport when the target has no room on any side', async () => {
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1000)
    vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(800)
    stubRect(document.getElementById('target-1')!, {
      width: 1000,
      height: 800,
      right: 1000,
      bottom: 800,
    })

    await renderTour(() => defaultTour({ step: 0 }))
    await wait(20)

    const top = parseFloat(dialog().style.top)
    expect(top).toBeGreaterThanOrEqual(8)
    expect(top).toBeLessThanOrEqual(792)
  })

  it('updates the tooltip width when maxWidth changes while the tour is open', async () => {
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1000)
    vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(800)
    stubRect(document.getElementById('target-1')!, {
      top: 100,
      left: 480,
      width: 40,
      height: 20,
      right: 520,
      bottom: 120,
    })

    const result = await renderTour(() => defaultTour({ maxWidth: 360 }))
    await vi.waitFor(() => expect(dialog().style.width).toBe('360px'))
    const tooltip = dialog()

    for (const maxWidth of [460, 300]) {
      await rerenderTour(result, () => defaultTour({ maxWidth }))
      await vi.waitFor(() => expect(tooltip.style.width).toBe(`${maxWidth}px`))
      expect(dialog()).toBe(tooltip)
    }
  })

  describe('centered steps', () => {
    it('uses maxWidth for a centered step after a targeted step was constrained', async () => {
      stubRect(document.getElementById('target-1')!, {
        width: 20,
        height: 20,
        right: 20,
        bottom: 20,
      })
      vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(200)
      vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(800)
      const ui = (step: number) => () =>
        h(Tour, { active: true, step, withOverlay: false }, () => [
          h(Tour.Step, { target: '#target-1' }, () => 'Targeted'),
          h(Tour.Step, null, () => 'Centered'),
        ])
      const result = await renderTour(ui(0))
      await wait(20)
      expect(dialog().style.width).toBe('184px')

      await rerenderTour(result, ui(1))
      expect(dialog().hasAttribute('data-centered')).toBe(true)
      expect(dialog().style.width).toBe('360px')
    })

    const centeredTour = (props: Record<string, any> = {}) =>
      h(Tour, { active: true, withOverlay: false, ...props }, () =>
        h(Tour.Step, { title: 'No Target Step' }, () => 'No target content'),
      )

    it('renders centered tooltip when step has no target', async () => {
      await renderTour(() => centeredTour({ step: 0 }))
      expect(getByText('No Target Step')).toBeTruthy()
      expect(getByText('No target content')).toBeTruthy()
    })

    it('centers the tooltip with CSS instead of measured inline coordinates on first open', async () => {
      const result = await renderTour(() => centeredTour({ active: false }))

      await rerenderTour(result, () => centeredTour({ active: true }))

      const tooltip = result.container.querySelector<HTMLElement>('.mantine-Tour-tooltip')!
      expect(tooltip.hasAttribute('data-centered')).toBe(true)
      expect(tooltip.style.top).toBe('')
      expect(tooltip.style.left).toBe('')
    })
  })

  describe('keyboard navigation', () => {
    it('navigates to next step with ArrowRight', async () => {
      const onStepChange = vi.fn()
      await renderTour(() => defaultTour({ step: 0, onStepChange }))

      await press('ArrowRight')
      expect(onStepChange).toHaveBeenCalledWith(1)
    })

    it('navigates to previous step with ArrowLeft', async () => {
      const onStepChange = vi.fn()
      await renderTour(() => defaultTour({ step: 1, onStepChange }))

      await press('ArrowLeft')
      expect(onStepChange).toHaveBeenCalledWith(0)
    })

    it('does not go below step 0 with ArrowLeft', async () => {
      const onStepChange = vi.fn()
      await renderTour(() => defaultTour({ step: 0, onStepChange }))

      await press('ArrowLeft')
      expect(onStepChange).not.toHaveBeenCalled()
    })

    it('closes the tour with ArrowRight on the last step', async () => {
      const onStepChange = vi.fn()
      const onClose = vi.fn()
      await renderTour(() => defaultTour({ step: 2, onStepChange, onClose }))

      await press('ArrowRight')
      expect(onStepChange).not.toHaveBeenCalled()
      expect(onClose).toHaveBeenCalledTimes(1)
    })

    it('closes tour with Escape', async () => {
      const onClose = vi.fn()
      await renderTour(() => defaultTour({ onClose }))

      await press('Escape')
      expect(onClose).toHaveBeenCalled()
    })

    it('does not respond to keyboard when withKeyboardNavigation is false', async () => {
      const onStepChange = vi.fn()
      const onClose = vi.fn()
      await renderTour(() =>
        defaultTour({ step: 0, onStepChange, onClose, withKeyboardNavigation: false }),
      )

      await press('ArrowRight')
      expect(onStepChange).not.toHaveBeenCalled()
    })

    it('does not close with Escape when closeOnEscape is false', async () => {
      const onClose = vi.fn()
      await renderTour(() => defaultTour({ onClose, closeOnEscape: false }))

      await press('Escape')
      expect(onClose).not.toHaveBeenCalled()
    })

    it('swaps ArrowLeft and ArrowRight in RTL direction', async () => {
      const onStepChange = vi.fn()
      await renderTour(() =>
        h(DirectionProvider, { initialDirection: 'rtl', detectDirection: false }, () =>
          defaultTour({ step: 1, onStepChange }),
        ),
      )

      await press('ArrowLeft')
      expect(onStepChange).toHaveBeenLastCalledWith(2)

      await press('ArrowRight')
      expect(onStepChange).toHaveBeenLastCalledWith(0)
    })

    it('ignores arrow hotkeys fired from inside the current step target', async () => {
      const onStepChange = vi.fn()
      const interactiveTarget = document.createElement('div')
      interactiveTarget.id = 'interactive-target'
      const slider = document.createElement('div')
      slider.setAttribute('role', 'slider')
      slider.tabIndex = 0
      interactiveTarget.appendChild(slider)
      container.appendChild(interactiveTarget)

      await renderTour(() =>
        h(
          Tour,
          {
            active: true,
            withOverlay: true,
            withOverlayInteraction: true,
            step: 0,
            onStepChange,
          },
          () => [
            h(
              Tour.Step,
              { target: '#interactive-target', title: 'Slider' },
              () => 'Use the slider',
            ),
            h(Tour.Step, { target: '#target-2', title: 'Second' }, () => 'Second'),
          ],
        ),
      )

      slider.focus()
      const event = new KeyboardEvent('keydown', {
        key: 'ArrowRight',
        bubbles: true,
        cancelable: true,
      })
      slider.dispatchEvent(event)
      expect(event.defaultPrevented).toBe(false)
      expect(onStepChange).not.toHaveBeenCalled()

      await fireEvent.keyDown(document.body, { key: 'ArrowRight' })
      expect(onStepChange).toHaveBeenCalledWith(1)
    })

    it('closes with Escape from an input and ignores arrow keys there', async () => {
      const onClose = vi.fn()
      const onStepChange = vi.fn()
      const input = document.createElement('input')
      container.appendChild(input)

      await renderTour(() => defaultTour({ withOverlayInteraction: true, onClose, onStepChange }))

      input.focus()
      await fireEvent.keyDown(input, { key: 'ArrowRight' })
      expect(onStepChange).not.toHaveBeenCalled()

      await fireEvent.keyDown(input, { key: 'Escape' })
      expect(onClose).toHaveBeenCalledTimes(1)
    })

    it('does not close with Escape that closes an open dropdown', async () => {
      const onClose = vi.fn()
      await renderTour(() => [
        h(Select, { label: 'Country', data: ['A', 'B'], comboboxProps: { withinPortal: false } }),
        defaultTour({ withOverlayInteraction: true, onClose }),
      ])

      await userEvent.click(getByLabelText('Country'))
      expect(getByRole('listbox')).toBeTruthy()

      await press('Escape')
      expect(onClose).not.toHaveBeenCalled()

      await press('Escape')
      expect(onClose).toHaveBeenCalledTimes(1)
    })
  })

  describe('lifecycle callbacks', () => {
    it('calls onStepOpen on initial mount', async () => {
      const onStepOpen = vi.fn()
      await renderTour(() => defaultTour({ onStepOpen }))
      expect(onStepOpen.mock.calls).toEqual([[0]])
    })

    it('calls onStepClose and onStepOpen when step changes via rerender', async () => {
      const onStepOpen = vi.fn()
      const onStepClose = vi.fn()
      const result = await renderTour(() => defaultTour({ step: 0, onStepOpen, onStepClose }))

      onStepOpen.mockClear()

      await rerenderTour(result, () => defaultTour({ step: 1, onStepOpen, onStepClose }))
      expect(onStepClose.mock.calls).toEqual([[0]])
      expect(onStepOpen.mock.calls).toEqual([[1]])
    })

    it('calls onStepClose for active step when tour closes', async () => {
      const onStepClose = vi.fn()
      await renderTour(() => defaultTour({ step: 1, onStepClose }))

      onStepClose.mockClear()

      await userEvent.click(getByText('Skip'))
      expect(onStepClose.mock.calls).toEqual([[1]])
    })

    it('calls onStepClose once when active becomes false without close()', async () => {
      const onStepClose = vi.fn()
      const result = await renderTour(() => defaultTour({ step: 1, onStepClose }))

      await rerenderTour(result, () => defaultTour({ active: false, step: 1, onStepClose }))
      expect(onStepClose.mock.calls).toEqual([[1]])
    })

    it('does not emit duplicate or phantom callbacks when reopened on another step', async () => {
      const onStepOpen = vi.fn()
      const onStepClose = vi.fn()
      const props = { onStepOpen, onStepClose }
      const result = await renderTour(() => defaultTour({ step: 2, ...props }))

      await userEvent.click(getByText('Skip'))
      expect(onStepClose.mock.calls).toEqual([[2]])

      await rerenderTour(result, () => defaultTour({ active: false, step: 2, ...props }))
      expect(onStepClose.mock.calls).toEqual([[2]])

      onStepOpen.mockClear()
      onStepClose.mockClear()

      await rerenderTour(result, () => defaultTour({ active: true, step: 0, ...props }))
      expect(onStepOpen.mock.calls).toEqual([[0]])
      expect(onStepClose).not.toHaveBeenCalled()
    })

    it('calls per-step onStepOpen callback', async () => {
      const stepOpen = vi.fn()
      await renderTour(() =>
        h(Tour, { active: true, withOverlay: false, step: 0 }, () =>
          h(Tour.Step, { target: '#target-1', title: 'S1', onStepOpen: stepOpen }, () => 'Content'),
        ),
      )
      expect(stepOpen).toHaveBeenCalledTimes(1)
    })

    it('calls the latest per-step onStepClose when the tour is closed', async () => {
      const spy = vi.fn()
      const onClose = vi.fn()
      const ui = (value: string) => () =>
        h(Tour, { active: true, withOverlay: false, onClose }, () =>
          h(
            Tour.Step,
            { target: '#target-1', title: 'S1', onStepClose: () => spy(value) },
            () => 'Content',
          ),
        )
      const result = await renderTour(ui('a'))

      await rerenderTour(result, ui('b'))

      await userEvent.click(getByText('Skip'))
      expect(spy).toHaveBeenCalledWith('b')
    })
  })

  describe('accessibility', () => {
    it('renders the tooltip as a dialog labelled by the title and described by the body', async () => {
      await renderTour(() => defaultTour())
      const element = getByRole('dialog', { name: 'Step 1 Title' })
      expect(document.getElementById(element.getAttribute('aria-describedby')!)?.textContent).toBe(
        'Step 1 Content',
      )
      expect(element.hasAttribute('aria-modal')).toBe(false)
    })

    it('updates the dialog name when the step changes', async () => {
      const result = await renderTour(() => defaultTour({ step: 0 }))

      await rerenderTour(result, () => defaultTour({ step: 1 }))
      expect(getByRole('dialog', { name: 'Step 2 Title' })).toBeTruthy()
    })

    it('labels the dialog with the step counter when the step has no title', async () => {
      await renderTour(() =>
        h(Tour, { active: true, withOverlay: false }, () => [
          h(Tour.Step, { target: '#target-1' }, () => 'Content only'),
          h(Tour.Step, { target: '#target-2' }, () => 'Second'),
        ]),
      )
      expect(getByRole('dialog', { name: '1 of 2' })).toBeTruthy()
    })

    it('moves focus inside the tooltip instead of the close button when focus is trapped', async () => {
      await renderTour(() => defaultTour({ withOverlay: true }))
      await wait(20)

      expect(contains(dialog(), document.activeElement)).toBe(true)
      expect(document.activeElement).not.toBe(getByLabelText('Close'))
    })

    it('focuses the tooltip when focus is not trapped', async () => {
      await renderTour(() => defaultTour({ withOverlay: false }))
      await wait(20)

      expect(document.activeElement).toBe(dialog())
    })
  })

  describe('overlay', () => {
    const overlay = (root: Element) => root.querySelector<SVGElement>('svg[role="presentation"]')
    const hitPath = (root: Element) =>
      root.querySelector<SVGPathElement>('svg[role="presentation"] > path')

    it('renders overlay when withOverlay is true', async () => {
      const { container: renderContainer } = await renderTour(() =>
        defaultTour({ withOverlay: true }),
      )
      expect(overlay(renderContainer)).not.toBe(null)
    })

    it('does not render overlay when withOverlay is false', async () => {
      const { container: renderContainer } = await renderTour(() =>
        defaultTour({ withOverlay: false }),
      )
      expect(overlay(renderContainer)).toBe(null)
    })

    it('sets data-with-overlay-interaction when withOverlayInteraction is true', async () => {
      const { container: renderContainer } = await renderTour(() =>
        defaultTour({ withOverlay: true, withOverlayInteraction: true }),
      )
      expect(overlay(renderContainer)!.hasAttribute('data-with-overlay-interaction')).toBe(true)
    })

    it('renders an even-odd hit path with a hole at the spotlight when withOverlayInteraction is set', async () => {
      stubRect(document.getElementById('target-1')!, {
        top: 100,
        left: 200,
        width: 50,
        height: 30,
      })

      const { container: renderContainer } = await renderTour(() =>
        defaultTour({
          withOverlay: true,
          withOverlayInteraction: true,
          spotlightPadding: 10,
          spotlightRadius: 6,
        }),
      )

      const path = hitPath(renderContainer)!
      expect(path.getAttribute('fill-rule')).toBe('evenodd')
      expect(path.style.pointerEvents).toBe('auto')
      expect(path.getAttribute('d')).toBe(
        'M-100000 -100000H100000V100000H-100000Z' +
          'M196 90H254A6 6 0 0 1 260 96V134A6 6 0 0 1 254 140H196A6 6 0 0 1 190 134V96A6 6 0 0 1 196 90Z',
      )
    })

    it('does not render the hit path without withOverlayInteraction', async () => {
      const { container: renderContainer } = await renderTour(() =>
        defaultTour({ withOverlay: true }),
      )
      expect(hitPath(renderContainer)).toBe(null)
    })

    it('blocks the whole overlay when the step has no target rect', async () => {
      const { container: renderContainer } = await renderTour(() =>
        h(Tour, { active: true, withOverlay: true, withOverlayInteraction: true }, () =>
          h(Tour.Step, { title: 'Centered' }, () => 'Centered'),
        ),
      )
      expect(hitPath(renderContainer)!.getAttribute('d')).toBe(
        'M-100000 -100000H100000V100000H-100000Z',
      )
    })

    it('closes on overlay click with closeOnOverlayClick and withOverlayInteraction', async () => {
      const onClose = vi.fn()
      const { container: renderContainer } = await renderTour(() =>
        defaultTour({
          withOverlay: true,
          withOverlayInteraction: true,
          closeOnOverlayClick: true,
          onClose,
        }),
      )

      await userEvent.click(hitPath(renderContainer)!)
      expect(onClose).toHaveBeenCalledTimes(1)
    })

    it('closes the tour on overlay click when closeOnOverlayClick is set', async () => {
      const onClose = vi.fn()
      const { container: renderContainer } = await renderTour(() =>
        defaultTour({ withOverlay: true, closeOnOverlayClick: true, onClose }),
      )

      await userEvent.click(overlay(renderContainer)!)
      expect(onClose).toHaveBeenCalledTimes(1)
    })

    it('does not close the tour on overlay click by default', async () => {
      const onClose = vi.fn()
      const { container: renderContainer } = await renderTour(() =>
        defaultTour({ withOverlay: true, onClose }),
      )

      await userEvent.click(overlay(renderContainer)!)
      expect(onClose).not.toHaveBeenCalled()
    })

    it('cuts the spotlight out of the overlay using target rect, spotlightPadding and spotlightRadius', async () => {
      stubRect(document.getElementById('target-1')!, {
        top: 100,
        left: 200,
        width: 50,
        height: 30,
      })

      const { container: renderContainer } = await renderTour(() =>
        defaultTour({ withOverlay: true, spotlightPadding: 10, spotlightRadius: 6 }),
      )

      const spotlight = renderContainer.querySelector('mask rect:nth-child(2)')!
      expect(spotlight.getAttribute('x')).toBe('190')
      expect(spotlight.getAttribute('y')).toBe('90')
      expect(spotlight.getAttribute('width')).toBe('70')
      expect(spotlight.getAttribute('height')).toBe('50')
      expect(spotlight.getAttribute('rx')).toBe('6')
    })

    it('updates the spotlight synchronously when the page scrolls', async () => {
      const rect = stubRect(document.getElementById('target-1')!, {
        top: 100,
        left: 200,
        width: 50,
        height: 30,
      })

      const { container: renderContainer } = await renderTour(() =>
        defaultTour({ withOverlay: true, spotlightPadding: 10 }),
      )

      const spotlight = renderContainer.querySelector('mask rect:nth-child(2)')!
      expect(spotlight.getAttribute('y')).toBe('90')

      rect.mockReturnValue(createRect({ top: 40, left: 200, width: 50, height: 30 }))
      window.dispatchEvent(new Event('scroll'))
      await flush()
      expect(spotlight.getAttribute('y')).toBe('30')
    })

    it('freezes the spotlight and the tooltip while the target is pressed and syncs them after release', async () => {
      vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1000)
      vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(800)
      const target = document.getElementById('target-1')!
      const rect = stubRect(target, { top: 100, left: 200, width: 50, height: 30 })

      const { container: renderContainer } = await renderTour(() =>
        defaultTour({ withOverlay: true, withOverlayInteraction: true, spotlightPadding: 10 }),
      )

      const spotlight = renderContainer.querySelector('mask rect:nth-child(2)')!
      const tooltipTop = dialog().style.top
      expect(spotlight.getAttribute('y')).toBe('90')

      target.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
      rect.mockReturnValue(createRect({ top: 101, left: 200, width: 50, height: 30 }))
      window.dispatchEvent(new Event('scroll'))
      await wait(20)
      expect(spotlight.getAttribute('y')).toBe('90')
      expect(dialog().style.top).toBe(tooltipTop)

      target.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
      await wait(50)
      expect(spotlight.getAttribute('y')).toBe('91')
      expect(dialog().style.top).not.toBe(tooltipTop)
    })

    it('removes the spotlight when switching to a step whose target is not mounted', async () => {
      stubRect(document.getElementById('target-1')!, { top: 10, left: 20, width: 30, height: 40 })
      const ui = (step: number) => () =>
        h(Tour, { active: true, withOverlay: true, step }, () => [
          h(Tour.Step, { target: '#target-1', title: 'Mounted' }, () => 'Mounted'),
          h(Tour.Step, { target: '#not-mounted-yet', title: 'Late' }, () => 'Late'),
        ])

      const result = await renderTour(ui(0))
      expect(result.container.querySelector('.mantine-Tour-spotlight')).not.toBe(null)

      await rerenderTour(result, ui(1))
      expect(result.container.querySelector('.mantine-Tour-spotlight')).toBe(null)
    })

    it('keeps focus in place when the overlay is pressed', async () => {
      const { container: renderContainer } = await renderTour(() =>
        defaultTour({ withOverlay: true }),
      )
      const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
      overlay(renderContainer)!.dispatchEvent(event)
      expect(event.defaultPrevented).toBe(true)
    })
  })

  describe('focus management', () => {
    const TourWithTrigger = defineComponent({
      props: { tourProps: { type: Object, default: () => ({}) } },
      setup(props) {
        const active = ref(false)
        return () => [
          h('button', { type: 'button', onClick: () => (active.value = true) }, 'Open tour'),
          defaultTour({
            withOverlay: true,
            ...props.tourProps,
            active: active.value,
            onClose: () => (active.value = false),
          }),
        ]
      },
    })

    it.each([
      ['Escape', () => press('Escape')],
      ['close button', () => userEvent.click(getByLabelText('Close'))],
      ['skip button', () => userEvent.click(getByText('Skip'))],
    ])('returns focus to the opener when closed with %s right after opening', async (_, action) => {
      await renderTour(() => h(TourWithTrigger), 'default')
      const trigger = getByRole('button', { name: 'Open tour' })
      await userEvent.click(trigger)
      await wait(50)
      expect(contains(dialog(), document.activeElement)).toBe(true)

      await action()
      await vi.waitFor(() => {
        expect(queryAllByRole('dialog')).toHaveLength(0)
        expect(document.activeElement).toBe(trigger)
      })
    })

    it('returns focus to the opener when closed with ArrowRight on the last step', async () => {
      await renderTour(() => h(TourWithTrigger, { tourProps: { defaultStep: 2 } }), 'default')
      const trigger = getByRole('button', { name: 'Open tour' })
      await userEvent.click(trigger)
      await wait(50)

      await press('ArrowRight')
      await vi.waitFor(() => expect(document.activeElement).toBe(trigger))
    })

    it('keeps focus inside the tooltip when the focused Back button unmounts', async () => {
      await renderTour(() => defaultTour({ withOverlay: true, defaultStep: 1 }))
      await wait(20)

      await userEvent.click(getByText('Back'))
      await wait(20)

      const element = getByRole('dialog', { name: 'Step 1 Title' })
      expect(contains(element, document.activeElement)).toBe(true)

      await tab()
      expect(contains(element, document.activeElement)).toBe(true)
    })
  })

  describe('scrolling', () => {
    it('calls scrollIntoView on target element by default', async () => {
      const scrollIntoView = vi.fn()
      const targetEl = document.getElementById('target-1')!
      targetEl.scrollIntoView = scrollIntoView

      await renderTour(() => defaultTour())
      expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center' })
    })

    it('uses custom scrollToHandler when provided', async () => {
      const scrollToHandler = vi.fn()
      const targetEl = document.getElementById('target-1')!
      targetEl.scrollIntoView = vi.fn()

      await renderTour(() => defaultTour({ scrollToHandler }))
      expect(scrollToHandler).toHaveBeenCalledWith(targetEl)
      expect(targetEl.scrollIntoView).not.toHaveBeenCalled()
    })

    it('does not scroll again when the parent re-renders with a new inline scrollToHandler', async () => {
      const handler = vi.fn()
      const result = await renderTour(() =>
        defaultTour({ scrollToHandler: (element: HTMLElement) => handler(element) }),
      )

      await rerenderTour(result, () =>
        defaultTour({ scrollToHandler: (element: HTMLElement) => handler(element) }),
      )
      expect(handler).toHaveBeenCalledTimes(1)
    })

    it('does not scroll when withScrollIntoView is false', async () => {
      const scrollIntoView = vi.fn()
      const targetEl = document.getElementById('target-1')!
      targetEl.scrollIntoView = scrollIntoView

      await renderTour(() => defaultTour({ withScrollIntoView: false }))
      expect(scrollIntoView).not.toHaveBeenCalled()
    })

    it('does not scroll when the target is fully visible in the viewport', async () => {
      const targetEl = document.getElementById('target-1')!
      stubRect(targetEl, visibleRect)
      targetEl.scrollIntoView = vi.fn()

      await renderTour(() => defaultTour())
      expect(targetEl.scrollIntoView).not.toHaveBeenCalled()
    })

    it('scrolls when the target is partially outside the viewport', async () => {
      const targetEl = document.getElementById('target-1')!
      stubRect(targetEl, { ...visibleRect, top: window.innerHeight - 10 })
      targetEl.scrollIntoView = vi.fn()

      await renderTour(() => defaultTour())
      expect(targetEl.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center' })
    })

    it('scrolls when the target is clipped by a scrollable ancestor', async () => {
      const targetEl = document.getElementById('target-1')!
      const scrollContainer = document.createElement('div')
      scrollContainer.style.overflow = 'auto'
      container.appendChild(scrollContainer)
      scrollContainer.appendChild(targetEl)
      stubRect(scrollContainer, { top: 300, left: 0, width: 500, height: 100 })
      stubRect(targetEl, visibleRect)
      targetEl.scrollIntoView = vi.fn()

      await renderTour(() => defaultTour())
      expect(targetEl.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center' })
    })

    it('calls scrollToHandler even when the target is fully visible', async () => {
      const scrollToHandler = vi.fn()
      const targetEl = document.getElementById('target-1')!
      stubRect(targetEl, visibleRect)

      await renderTour(() => defaultTour({ scrollToHandler }))
      expect(scrollToHandler).toHaveBeenCalledWith(targetEl)
    })
  })

  describe('per-step overrides', () => {
    it('hides overlay for step with withOverlay={false}', async () => {
      const { container: renderContainer } = await renderTour(() =>
        h(Tour, { active: true, withOverlay: true, step: 0 }, () =>
          h(Tour.Step, { target: '#target-1', title: 'S1', withOverlay: false }, () => 'Content'),
        ),
      )
      expect(renderContainer.querySelector('svg[role="presentation"]')).toBe(null)
    })
  })

  describe('beacon mode', () => {
    const beaconTour = (props: Record<string, any> = {}) =>
      defaultTour({ mode: 'beacon', defaultStep: -1, ...props })

    const getBeacons = () => queryAllByRole('button', { name: /^Start tour/ })

    it('renders a beacon per step and no tooltip', async () => {
      await renderTour(() => beaconTour())
      expect(getBeacons()).toHaveLength(3)
      expect(queryAllByRole('dialog')).toHaveLength(0)
    })

    it('resumes updates after release even when the target stops pointerup propagation', async () => {
      const target = document.getElementById('target-1')!
      target.addEventListener('pointerup', (event) => event.stopPropagation())
      const rect = stubRect(target, { top: 100, left: 200, width: 50, height: 30 })
      await renderTour(() => beaconTour())
      const beacon = getBeacons()[0]
      const beaconTransform = beacon.style.transform

      target.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
      target.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
      rect.mockReturnValue(createRect({ top: 101, left: 200, width: 50, height: 30 }))
      window.dispatchEvent(new Event('scroll'))
      await wait(50)
      expect(beacon.style.transform).not.toBe(beaconTransform)
    })

    it('freezes the beacon while its target is pressed and syncs it after release', async () => {
      const target = document.getElementById('target-1')!
      const rect = stubRect(target, { top: 100, left: 200, width: 50, height: 30 })
      await renderTour(() => beaconTour())
      const beacon = getBeacons()[0]
      const beaconTop = beacon.style.transform

      target.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
      rect.mockReturnValue(createRect({ top: 101, left: 200, width: 50, height: 30 }))
      window.dispatchEvent(new Event('scroll'))
      await wait(20)
      expect(beacon.style.transform).toBe(beaconTop)

      target.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
      await wait(50)
      expect(beacon.style.transform).not.toBe(beaconTop)
    })

    it('includes the step title in the beacon accessible name', async () => {
      await renderTour(() => beaconTour())
      expect(getByRole('button', { name: 'Start tour: Step 2 Title' })).toBeTruthy()
    })

    it('does not render a beacon for steps with withBeacon={false}', async () => {
      await renderTour(() =>
        h(Tour, { active: true, withOverlay: false, mode: 'beacon', defaultStep: -1 }, () => [
          h(Tour.Step, { target: '#target-1', title: 'Step 1 Title' }, () => 'Step 1 Content'),
          h(
            Tour.Step,
            { target: '#target-2', title: 'Step 2 Title', withBeacon: false },
            () => 'Step 2 Content',
          ),
          h(Tour.Step, { target: '#target-3', title: 'Step 3 Title' }, () => 'Step 3 Content'),
        ]),
      )
      expect(getBeacons()).toHaveLength(2)
    })

    it('opens the clicked step and hides beacons', async () => {
      await renderTour(() => beaconTour())
      await userEvent.click(getBeacons()[1])

      expect(getByText('Step 2 Title')).toBeTruthy()
      expect(getBeacons()).toHaveLength(0)
    })

    it('emits lifecycle callbacks only when a beacon step opens or closes', async () => {
      const onStepOpen = vi.fn()
      const onStepClose = vi.fn()
      const stepOpen = vi.fn()
      await renderTour(() =>
        h(
          Tour,
          {
            active: true,
            withOverlay: false,
            mode: 'beacon',
            defaultStep: -1,
            onStepOpen,
            onStepClose,
          },
          () => [
            h(Tour.Step, { target: '#target-1', title: 'Step 1 Title' }, () => 'Step 1 Content'),
            h(
              Tour.Step,
              { target: '#target-2', title: 'Step 2 Title', onStepOpen: stepOpen },
              () => 'Step 2 Content',
            ),
          ],
        ),
      )
      expect(onStepOpen).not.toHaveBeenCalled()
      expect(onStepClose).not.toHaveBeenCalled()

      await userEvent.click(getBeacons()[1])
      expect(onStepOpen.mock.calls).toEqual([[1]])
      expect(stepOpen).toHaveBeenCalledTimes(1)
      expect(onStepClose).not.toHaveBeenCalled()

      await userEvent.click(getByText('Skip'))
      expect(onStepClose.mock.calls).toEqual([[1]])
      expect(onStepOpen.mock.calls).toEqual([[1]])
    })

    it('moves focus to the tooltip when a beacon is clicked', async () => {
      await renderTour(() => beaconTour())
      await userEvent.click(getBeacons()[1])
      await wait(20)

      expect(document.activeElement).toBe(getByRole('dialog', { name: 'Step 2 Title' }))
    })

    it('returns focus to the beacon when the tooltip is closed and the tour stays active', async () => {
      await renderTour(() => beaconTour())
      await userEvent.click(getBeacons()[1])
      await userEvent.click(getByText('Skip'))

      expect(getBeacons()).toHaveLength(3)
      expect(document.activeElement).toBe(getBeacons()[1])
    })

    it('scrolls to the target again when the same beacon is reopened', async () => {
      const scrollToHandler = vi.fn()
      await renderTour(() => beaconTour({ scrollToHandler, transitionProps: { duration: 20 } }))

      await userEvent.click(getBeacons()[1])
      await userEvent.click(getByText('Skip'))
      await wait(100)
      await userEvent.click(getBeacons()[1])
      await wait()

      expect(scrollToHandler).toHaveBeenCalledTimes(2)
      expect(scrollToHandler).toHaveBeenLastCalledWith(document.getElementById('target-2'))
    })

    it('does not animate the tooltip position when a beacon opens', async () => {
      await renderTour(() => beaconTour({ stepTransitionDuration: 50 }))
      await wait(20)

      await userEvent.click(getBeacons()[1])
      expect(dialog().style.transition).not.toContain('top')

      await userEvent.click(getByText('Skip'))
      await userEvent.click(getBeacons()[2])
      expect(dialog().style.transition).not.toContain('top')
    })

    it('ignores Escape while no beacon tooltip is open', async () => {
      const onClose = vi.fn()
      const onStepClose = vi.fn()
      await renderTour(() => beaconTour({ onClose, onStepClose }))

      await press('Escape')
      expect(onClose).not.toHaveBeenCalled()
      expect(onStepClose).not.toHaveBeenCalled()
      expect(getBeacons()).toHaveLength(3)
    })

    it('closes the open beacon tooltip with Escape and calls onClose', async () => {
      const onClose = vi.fn()
      await renderTour(() => beaconTour({ onClose }))
      await userEvent.click(getBeacons()[0])
      expect(dialog()).toBeTruthy()

      await press('Escape')
      expect(queryAllByRole('dialog')).toHaveLength(0)
      expect(onClose).toHaveBeenCalledTimes(1)
    })
  })

  describe('focus trap', () => {
    it('traps Tab inside the tooltip while the overlay blocks the page', async () => {
      await renderTour(() => defaultTour({ withOverlay: true }))
      await wait(20)

      const element = dialog()
      getByRole('button', { name: 'Next' }).focus()
      await tab()
      expect(contains(element, document.activeElement)).toBe(true)

      getByLabelText('Close').focus()
      await tab({ shift: true })
      expect(contains(element, document.activeElement)).toBe(true)
    })

    it.each([
      ['withOverlay={false}', { withOverlay: false }],
      ['withOverlayInteraction', { withOverlay: true, withOverlayInteraction: true }],
    ])('lets Tab leave the tooltip with %s', async (_, props) => {
      await renderTour(() => defaultTour(props))
      await wait(20)

      getByRole('button', { name: 'Next' }).focus()
      await tab()
      expect(contains(dialog(), document.activeElement)).toBe(false)
    })
  })

  describe('uncontrolled step', () => {
    const UncontrolledTour = defineComponent({
      props: { tourProps: { type: Object, default: () => ({}) } },
      setup(props) {
        const active = ref(false)
        return () => [
          h('button', { type: 'button', onClick: () => (active.value = true) }, 'Start tour'),
          defaultTour({
            active: active.value,
            onClose: () => (active.value = false),
            ...props.tourProps,
          }),
        ]
      },
    })

    it('restarts from the first step after the tour is closed', async () => {
      await renderTour(() => h(UncontrolledTour))
      await userEvent.click(getByText('Start tour'))
      await userEvent.click(getByText('Next'))
      expect(getByText('Step 2 Title')).toBeTruthy()

      await userEvent.click(getByText('Skip'))
      await wait(300)
      expect(queryAllByRole('dialog')).toHaveLength(0)

      await userEvent.click(getByText('Start tour'))
      expect(getByText('Step 1 Title')).toBeTruthy()
    })

    it('restarts from defaultStep and reports the reset through onStepChange', async () => {
      const onStepChange = vi.fn()
      await renderTour(() => h(UncontrolledTour, { tourProps: { defaultStep: 1, onStepChange } }))
      await userEvent.click(getByText('Start tour'))
      await userEvent.click(getByText('Next'))
      expect(getByText('Step 3 Title')).toBeTruthy()
      expect(onStepChange.mock.calls).toEqual([[2]])

      await userEvent.click(getByText('Close'))
      await wait(300)
      expect(onStepChange.mock.calls).toEqual([[2], [1]])

      await userEvent.click(getByText('Start tour'))
      expect(getByText('Step 2 Title')).toBeTruthy()
    })

    it('keeps the current step when the step is controlled', async () => {
      const ControlledTour = defineComponent({
        setup() {
          const active = ref(false)
          const step = ref(0)
          return () => [
            h('button', { type: 'button', onClick: () => (active.value = true) }, 'Start tour'),
            defaultTour({
              active: active.value,
              step: step.value,
              onStepChange: (value: number) => (step.value = value),
              onClose: () => (active.value = false),
            }),
          ]
        },
      })

      await renderTour(() => h(ControlledTour))
      await userEvent.click(getByText('Start tour'))
      await userEvent.click(getByText('Next'))
      await userEvent.click(getByText('Skip'))
      await wait(300)

      await userEvent.click(getByText('Start tour'))
      expect(getByText('Step 2 Title')).toBeTruthy()
    })
  })

  describe('Vue-specific behavior', () => {
    it('renders VNode step titles without re-render loops', async () => {
      const spy = vi.spyOn(console, 'warn').mockImplementation(() => {})
      await renderTour(() =>
        h(Tour, { active: true, withOverlay: false }, () =>
          h(Tour.Step, { target: '#target-1', title: h('b', 'Bold title') }, () => 'Content'),
        ),
      )
      expect(getByRole('dialog', { name: 'Bold title' }).querySelector('b')).toBeTruthy()
      expect(spy).not.toHaveBeenCalled()
    })

    it('supports v-model:step', async () => {
      const onUpdate = vi.fn()
      await renderTour(() => defaultTour({ step: 0, 'onUpdate:step': onUpdate }))

      await userEvent.click(getByText('Next'))
      expect(onUpdate).toHaveBeenCalledWith(1)
    })
  })
})
