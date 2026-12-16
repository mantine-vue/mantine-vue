import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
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
import { DirectionProvider } from '../../core'
import { Tour, TourRoot } from './Tour'

const STEPS = [
  { target: 'target-1', title: 'Step 1 Title', body: 'Step 1 Content' },
  { target: 'target-2', title: 'Step 2 Title', body: 'Step 2 Content' },
]

/** `Tour.Root` with its parts: `step` is controlled when passed, local state otherwise. */
const CompoundTour = defineComponent({
  inheritAttrs: false,
  props: { step: { type: Number, default: undefined } },
  setup(props, { attrs }) {
    const uncontrolledStep = ref(0)
    return () => {
      const step = props.step ?? uncontrolledStep.value
      const current = STEPS[step] || STEPS[0]
      const { onStepChange, ...rest } = attrs as Record<string, any>

      return h(
        Tour.Root,
        {
          active: true,
          stepsCount: STEPS.length,
          step,
          onStepChange: (value: number) => {
            uncontrolledStep.value = value
            onStepChange?.(value)
          },
          ...rest,
        },
        () => [
          h(Tour.Overlay, { targetRect: null }),
          h(
            Tour.Tooltip,
            { targetElement: document.getElementById(current.target), mounted: true },
            () => [
              h(Tour.CloseButton),
              h(Tour.Title, null, () => current.title),
              h(Tour.Body, null, () => current.body),
              h(Tour.Navigation),
            ],
          ),
        ],
      )
    }
  },
})

async function wait(ms = 0) {
  await new Promise((resolve) => setTimeout(resolve, ms))
  await flush()
}

async function renderWithAct(ui: Renderable) {
  const result = render(ui)
  await wait()
  return result
}

const press = (key: string) => userEvent.keyboard(document.activeElement ?? document.body, key)

/** Tab press that a focus trap can intercept (see Tour.test.ts). */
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

const contains = (element: Element, child: Element | null) => !!child && element.contains(child)

describe('@mantine-vue/core/TourRoot', () => {
  let container: HTMLDivElement

  beforeEach(() => {
    container = document.createElement('div')
    for (let i = 1; i <= 2; i++) {
      const button = document.createElement('button')
      button.id = `target-${i}`
      button.textContent = `Target ${i}`
      container.appendChild(button)
    }
    document.body.appendChild(container)
  })

  afterEach(() => {
    container.remove()
  })

  it('has correct component name', () => {
    expect((TourRoot as any).name).toBe('TourRoot')
  })

  it('renders nothing when active is false', async () => {
    await renderWithAct(() => h(CompoundTour, { active: false }))
    expect(queryAllByText('Step 1 Title')).toHaveLength(0)
  })

  it('renders the compound tooltip with the current step content', async () => {
    await renderWithAct(() => h(CompoundTour))
    expect(getByText('Step 1 Title')).toBeTruthy()
    expect(getByText('Step 1 Content')).toBeTruthy()
    expect(getByText('1 of 2')).toBeTruthy()
  })

  it('navigates with the Next and Back buttons', async () => {
    await renderWithAct(() => h(CompoundTour))

    await userEvent.click(getByText('Next'))
    expect(getByText('Step 2 Title')).toBeTruthy()

    await userEvent.click(getByText('Back'))
    expect(getByText('Step 1 Title')).toBeTruthy()
  })

  it('uses stepsCount for the step counter and the last step', async () => {
    const onClose = vi.fn()
    await renderWithAct(() =>
      h(Tour.Root, { active: true, stepsCount: 3, defaultStep: 0, onClose }, () => [
        h(Tour.Overlay, { targetRect: null }),
        h(Tour.Tooltip, { mounted: true }, () => h(Tour.Navigation)),
      ]),
    )

    expect(getByText('1 of 3')).toBeTruthy()
    await userEvent.click(getByText('Next'))
    expect(getByText('2 of 3')).toBeTruthy()
    expect(getByText('Next')).toBeTruthy()

    await press('ArrowRight')
    expect(getByText('3 of 3')).toBeTruthy()
    expect(onClose).not.toHaveBeenCalled()

    await press('ArrowRight')
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  describe('keyboard navigation', () => {
    it('closes with Escape from an input', async () => {
      const onClose = vi.fn()
      const input = document.createElement('input')
      container.appendChild(input)
      await renderWithAct(() => h(CompoundTour, { onClose }))

      input.focus()
      await fireEvent.keyDown(input, { key: 'Escape' })
      expect(onClose).toHaveBeenCalledTimes(1)
    })

    it('navigates to next step with ArrowRight', async () => {
      const onStepChange = vi.fn()
      await renderWithAct(() => h(CompoundTour, { step: 0, onStepChange }))

      await press('ArrowRight')
      expect(onStepChange).toHaveBeenCalledWith(1)
    })

    it('navigates to previous step with ArrowLeft', async () => {
      const onStepChange = vi.fn()
      await renderWithAct(() => h(CompoundTour, { step: 1, onStepChange }))

      await press('ArrowLeft')
      expect(onStepChange).toHaveBeenCalledWith(0)
    })

    it('does not go below step 0 with ArrowLeft', async () => {
      const onStepChange = vi.fn()
      await renderWithAct(() => h(CompoundTour, { step: 0, onStepChange }))

      await press('ArrowLeft')
      expect(onStepChange).not.toHaveBeenCalled()
    })

    it('closes the tour with ArrowRight on the last step', async () => {
      const onStepChange = vi.fn()
      const onClose = vi.fn()
      await renderWithAct(() => h(CompoundTour, { step: 1, onStepChange, onClose }))

      await press('ArrowRight')
      expect(onStepChange).not.toHaveBeenCalled()
      expect(onClose).toHaveBeenCalledTimes(1)
    })

    it('closes tour with Escape', async () => {
      const onClose = vi.fn()
      await renderWithAct(() => h(CompoundTour, { onClose }))

      await press('Escape')
      expect(onClose).toHaveBeenCalled()
    })

    it('does not respond to arrow keys when withKeyboardNavigation is false', async () => {
      const onStepChange = vi.fn()
      await renderWithAct(() =>
        h(CompoundTour, { step: 0, onStepChange, withKeyboardNavigation: false }),
      )

      await press('ArrowRight')
      expect(onStepChange).not.toHaveBeenCalled()
    })

    it('does not close with Escape when closeOnEscape is false', async () => {
      const onClose = vi.fn()
      await renderWithAct(() => h(CompoundTour, { onClose, closeOnEscape: false }))

      await press('Escape')
      expect(onClose).not.toHaveBeenCalled()
    })

    it('swaps ArrowLeft and ArrowRight in RTL direction', async () => {
      const onStepChange = vi.fn()
      await renderWithAct(() =>
        h(DirectionProvider, { initialDirection: 'rtl', detectDirection: false }, () =>
          h(CompoundTour, { step: 0, onStepChange }),
        ),
      )

      await press('ArrowLeft')
      expect(onStepChange).toHaveBeenLastCalledWith(1)
    })

    it('ignores arrow hotkeys fired from inside the Tour.Tooltip target element', async () => {
      const onStepChange = vi.fn()
      const slider = document.createElement('div')
      slider.setAttribute('role', 'slider')
      slider.tabIndex = 0
      document.getElementById('target-1')!.appendChild(slider)

      await renderWithAct(() => h(CompoundTour, { step: 0, onStepChange }))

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
  })

  describe('lifecycle callbacks', () => {
    it('calls onStepOpen once on mount', async () => {
      const onStepOpen = vi.fn()
      await renderWithAct(() => h(CompoundTour, { onStepOpen }))
      expect(onStepOpen.mock.calls).toEqual([[0]])
    })

    it('calls onStepClose and onStepOpen when step changes', async () => {
      const onStepOpen = vi.fn()
      const onStepClose = vi.fn()
      const result = await renderWithAct(() =>
        h(CompoundTour, { step: 0, onStepOpen, onStepClose }),
      )
      onStepOpen.mockClear()

      await result.rerender(() => h(CompoundTour, { step: 1, onStepOpen, onStepClose }))
      await wait()
      expect(onStepClose.mock.calls).toEqual([[0]])
      expect(onStepOpen.mock.calls).toEqual([[1]])
    })

    it('calls onStepClose once when active becomes false', async () => {
      const onStepClose = vi.fn()
      const result = await renderWithAct(() => h(CompoundTour, { step: 1, onStepClose }))

      await result.rerender(() => h(CompoundTour, { active: false, step: 1, onStepClose }))
      await wait()
      expect(onStepClose.mock.calls).toEqual([[1]])
    })

    it('does not emit duplicate callbacks when reopened on another step', async () => {
      const onStepOpen = vi.fn()
      const onStepClose = vi.fn()
      const props = { onStepOpen, onStepClose }
      const result = await renderWithAct(() => h(CompoundTour, { step: 1, ...props }))

      await userEvent.click(getByText('Skip'))
      expect(onStepClose.mock.calls).toEqual([[1]])

      await result.rerender(() => h(CompoundTour, { active: false, step: 1, ...props }))
      await wait()
      expect(onStepClose.mock.calls).toEqual([[1]])
      onStepOpen.mockClear()
      onStepClose.mockClear()

      await result.rerender(() => h(CompoundTour, { active: true, step: 0, ...props }))
      await wait()
      expect(onStepOpen.mock.calls).toEqual([[0]])
      expect(onStepClose).not.toHaveBeenCalled()
    })
  })

  describe('accessibility', () => {
    it('renders Tour.Tooltip as a dialog labelled by Tour.Title and described by Tour.Body', async () => {
      await renderWithAct(() => h(CompoundTour))
      const dialog = getByRole('dialog', { name: 'Step 1 Title' })
      expect(document.getElementById(dialog.getAttribute('aria-describedby')!)?.textContent).toBe(
        'Step 1 Content',
      )
    })

    it('moves focus inside Tour.Tooltip instead of the close button when focus is trapped', async () => {
      await renderWithAct(() => h(CompoundTour))
      await wait(20)
      const dialog = getByRole('dialog')
      expect(contains(dialog, document.activeElement)).toBe(true)
      expect(document.activeElement).not.toBe(getByLabelText('Close'))
    })

    it('focuses Tour.Tooltip when focus is not trapped', async () => {
      await renderWithAct(() => h(CompoundTour, { withOverlay: false }))
      await wait(20)
      expect(document.activeElement).toBe(getByRole('dialog'))
    })

    it('traps Tab inside Tour.Tooltip while Tour.Overlay blocks the page', async () => {
      await renderWithAct(() => h(CompoundTour))
      await wait(20)

      const dialog = getByRole('dialog')
      getByRole('button', { name: 'Next' }).focus()
      await tab()
      expect(contains(dialog, document.activeElement)).toBe(true)

      getByLabelText('Close').focus()
      await tab({ shift: true })
      expect(contains(dialog, document.activeElement)).toBe(true)
    })

    it.each([
      ['withOverlay={false}', { withOverlay: false }],
      ['withOverlayInteraction', { withOverlayInteraction: true }],
    ])('lets Tab leave Tour.Tooltip with %s', async (_, props) => {
      await renderWithAct(() => h(CompoundTour, props))
      await wait(20)

      getByRole('button', { name: 'Next' }).focus()
      await tab()
      expect(contains(getByRole('dialog'), document.activeElement)).toBe(false)
    })

    it('moves focus to Tour.Tooltip when the focused Back button unmounts', async () => {
      await renderWithAct(() => h(CompoundTour))
      await userEvent.click(getByText('Next'))
      await userEvent.click(getByText('Back'))
      await wait(20)
      expect(document.activeElement).toBe(getByRole('dialog', { name: 'Step 1 Title' }))
    })
  })

  it('hides Tour.Overlay and Tour.CloseButton with withOverlay and withCloseButton', async () => {
    await renderWithAct(() => h(CompoundTour, { withOverlay: false, withCloseButton: false }))
    expect(document.querySelector('svg[role="presentation"]')).toBe(null)
    expect(queryAllByLabelText('Close')).toHaveLength(0)
  })

  describe('uncontrolled step', () => {
    const UncontrolledTour = defineComponent({
      setup(_, { attrs }) {
        const active = ref(true)
        const step = ref(0)
        return () => {
          const current = STEPS[step.value] || STEPS[0]
          return [
            h('button', { type: 'button', onClick: () => (active.value = true) }, 'Start tour'),
            h(
              Tour.Root,
              {
                active: active.value,
                stepsCount: STEPS.length,
                onStepChange: (value: number) => (step.value = value),
                onClose: () => (active.value = false),
                withOverlay: false,
                ...attrs,
              },
              () =>
                h(
                  Tour.Tooltip,
                  { targetElement: document.getElementById(current.target), mounted: true },
                  () => [h(Tour.Title, null, () => current.title), h(Tour.Navigation)],
                ),
            ),
          ]
        }
      },
    })

    it('restarts from defaultStep after the tour is closed', async () => {
      await renderWithAct(() => h(UncontrolledTour))
      await userEvent.click(getByText('Next'))
      expect(getByText('Step 2 Title')).toBeTruthy()

      await userEvent.click(getByText('Close'))
      expect(queryAllByRole('dialog')).toHaveLength(0)

      await userEvent.click(getByText('Start tour'))
      expect(getByText('Step 1 Title')).toBeTruthy()
    })
  })
})
