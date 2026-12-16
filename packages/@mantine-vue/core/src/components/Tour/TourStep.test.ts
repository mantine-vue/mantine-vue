import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { render } from '@mantine-vue-tests/core'
import { TourStep } from './Tour'

describe('@mantine-vue/core/TourStep', () => {
  it('has correct component name', () => {
    expect((TourStep as any).name).toBe('TourStep')
  })

  it('renders nothing (data-only component)', () => {
    const { container } = render(() => h(TourStep, { title: 'Test' }, () => 'Content'))
    expect(container.querySelector('[data-testid]')).toBe(null)
    expect(container.textContent).not.toContain('Test')
    expect(container.textContent).not.toContain('Content')
  })
})
