import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { getByText, queryAllByText, render, userEvent } from '@mantine-vue-tests/core'
import { provideTourContext, type TourContextValue } from './Tour.context'
import { TourNavigation } from './Tour'

function createMockContext(overrides: Partial<TourContextValue> = {}): TourContextValue {
  return {
    getStyles: () => ({}) as any,
    step: 0,
    setStep: vi.fn(),
    stepsCount: 3,
    close: vi.fn(),
    withOverlay: true,
    withOverlayInteraction: false,
    withCloseButton: true,
    spotlightPadding: 8,
    spotlightRadius: 4,
    closeOnOverlayClick: false,
    transitionProps: undefined,
    labels: {
      skip: 'Skip',
      back: 'Back',
      next: 'Next',
      close: 'Close',
      stepCounter: (current: number, total: number) => `${current} of ${total}`,
      beacon: 'Start tour',
    },
    titleId: 'tour-title',
    bodyId: 'tour-body',
    titleMounted: false,
    bodyMounted: false,
    registerTitle: vi.fn(),
    registerBody: vi.fn(),
    targetElement: null,
    setTargetElement: vi.fn(),
    ...overrides,
  }
}

function renderNavigation(
  props: Record<string, any> = {},
  contextOverrides: Partial<TourContextValue> = {},
) {
  const ctx = createMockContext(contextOverrides)
  const Provider = defineComponent({
    setup(_, { slots }) {
      provideTourContext(ctx)
      return () => slots.default?.()
    },
  })
  return { ctx, ...render(() => h(Provider, null, () => h(TourNavigation, props))) }
}

const defaultProps = {}

describe('@mantine-vue/core/TourNavigation', () => {
  it('has correct component name', () => {
    expect((TourNavigation as any).name).toBe('TourNavigation')
  })

  it('renders skip, next buttons and step counter on first step', () => {
    renderNavigation(defaultProps, { step: 0 })
    expect(getByText('Skip')).toBeTruthy()
    expect(getByText('Next')).toBeTruthy()
    expect(getByText('1 of 3')).toBeTruthy()
    expect(queryAllByText('Back')).toHaveLength(0)
  })

  it('renders back button on non-first step', () => {
    renderNavigation(defaultProps, { step: 1 })
    expect(getByText('Back')).toBeTruthy()
  })

  it('renders close label on last step', () => {
    renderNavigation(defaultProps, { step: 2 })
    expect(queryAllByText('Next')).toHaveLength(0)
    expect(queryAllByText('Close').length).toBeGreaterThanOrEqual(1)
  })

  it('calls setStep when next is clicked', async () => {
    const { ctx } = renderNavigation(defaultProps, { step: 0 })
    await userEvent.click(getByText('Next'))
    expect(ctx.setStep).toHaveBeenCalledWith(1)
  })

  it('calls setStep when back is clicked', async () => {
    const { ctx } = renderNavigation(defaultProps, { step: 1 })
    await userEvent.click(getByText('Back'))
    expect(ctx.setStep).toHaveBeenCalledWith(0)
  })

  it('calls close when skip is clicked', async () => {
    const { ctx } = renderNavigation(defaultProps, { step: 0 })
    await userEvent.click(getByText('Skip'))
    expect(ctx.close).toHaveBeenCalled()
  })

  it('calls close on last step when close button is clicked', async () => {
    const { ctx } = renderNavigation(defaultProps, { step: 2 })
    const closeButtons = queryAllByText('Close')
    await userEvent.click(closeButtons[closeButtons.length - 1])
    expect(ctx.close).toHaveBeenCalled()
  })
})
