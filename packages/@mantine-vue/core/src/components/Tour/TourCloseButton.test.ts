import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { createContextContainer, getByLabelText, render, userEvent } from '@mantine-vue-tests/core'
import { Tour, TourCloseButton } from './Tour'

const TestContainer = createContextContainer(TourCloseButton, Tour.Root, {
  active: true,
  stepsCount: 1,
})

const defaultProps = {}

describe('@mantine-vue/core/TourCloseButton', () => {
  it('has correct component name', () => {
    expect((TourCloseButton as any).name).toBe('TourCloseButton')
  })

  it('renders close button with aria-label', () => {
    render(() => h(TestContainer, defaultProps))
    expect(getByLabelText('Close')).toBeTruthy()
  })

  it('calls context close on click', async () => {
    const onClose = vi.fn()
    const Container = createContextContainer(TourCloseButton, Tour.Root, {
      active: true,
      stepsCount: 1,
      onClose,
    })
    render(() => h(Container, defaultProps))
    await userEvent.click(getByLabelText('Close'))
    expect(onClose).toHaveBeenCalled()
  })
})
