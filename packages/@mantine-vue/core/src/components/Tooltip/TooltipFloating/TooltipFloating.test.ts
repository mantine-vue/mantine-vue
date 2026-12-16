import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { getByRole, getByText, render, userEvent, tests } from '@mantine-vue-tests/core'
import { TooltipFloating } from './TooltipFloating'

/** A target that calls `onMouseenter` with an event that has no mouse coordinates. */
const TargetWithoutMouseCoordinates = defineComponent({
  inheritAttrs: false,
  setup(_, { attrs }) {
    return () =>
      h(
        'button',
        {
          type: 'button',
          onClick: () => (attrs.onMouseenter as any)?.({ chartX: 10, chartY: 20 }),
        },
        'target',
      )
  },
})

describe('@mantine-vue/core/TooltipFloating', () => {
  tests.itFollowsParentChildren({ component: TooltipFloating, props: { label: 'tip' } })

  it('does not set NaN position when children call onMouseEnter without mouse coordinates', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

    render(() =>
      h(TooltipFloating, { label: 'test-tooltip', withinPortal: false }, () =>
        h(TargetWithoutMouseCoordinates),
      ),
    )

    await userEvent.click(getByRole('button'))

    const nanWarnings = [...errorSpy.mock.calls, ...warnSpy.mock.calls].filter((call) =>
      String(call[0]).includes('NaN'),
    )
    errorSpy.mockRestore()
    warnSpy.mockRestore()

    expect(nanWarnings).toHaveLength(0)
    expect(getByText('test-tooltip').getAttribute('style')).not.toContain('NaN')
  })

  describe('Vue-specific behavior', () => {
    it('opens at the pointer on mouseenter and hides on mouseleave', async () => {
      const { container } = render(() =>
        h(TooltipFloating, { label: 'Floating', withinPortal: false }, () =>
          h('button', { class: 'target' }, 'Target'),
        ),
      )
      const target = container.querySelector('.target')!
      target.dispatchEvent(new MouseEvent('mouseenter', { clientX: 20, clientY: 30 }))
      await Promise.resolve()
      expect(getByRole('tooltip').textContent).toBe('Floating')

      target.dispatchEvent(new MouseEvent('mouseleave'))
      await Promise.resolve()
      expect(getByRole('tooltip', { hidden: true }).style.display).toBe('none')
    })
  })
})
