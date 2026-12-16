import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { queryAllByText, render, tests } from '@mantine-vue-tests/core'
import { OptionalPortal } from './OptionalPortal'

describe('@mantine-vue/core/OptionalPortal', () => {
  tests.itHasExtend({ component: OptionalPortal, props: {} })

  it('correctly handles withinPortal prop', async () => {
    const target = document.createElement('div')
    // A non-test environment, so `withinPortal` actually portals.
    const { container, rerender } = render(
      () => h(OptionalPortal, { withinPortal: false, target }, () => h('span', 'test-portal')),
      undefined,
      { env: 'default' } as any,
    )
    expect(queryAllByText('test-portal', container)).toHaveLength(1)
    expect(target.querySelectorAll('*')).toHaveLength(0)

    await rerender(() =>
      h(OptionalPortal, { withinPortal: true, target }, () => h('span', 'test-portal')),
    )
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(queryAllByText('test-portal', container)).toHaveLength(0)
    expect(target.querySelectorAll('*')).toHaveLength(1)
  })

  describe('Vue-specific behavior', () => {
    it('renders children inline in the test environment even when withinPortal is set', () => {
      const { container } = render(() =>
        h(OptionalPortal, { withinPortal: true }, () => h('div', 'Inline')),
      )
      expect(container.textContent).toContain('Inline')
    })
  })
})
