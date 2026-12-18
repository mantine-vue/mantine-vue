import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { getByRole, queryAllByText, render, userEvent, waitFor } from '@mantine-vue-tests/core'
import { Modal } from '../Modal'
import { Popover } from './index'

describe('@mantine-vue/core/Popover escape layers', () => {
  it.each([true, false])(
    'dismisses only the focused dropdown inside a modal (withinPortal=%s)',
    async (withinPortal) => {
      const onClose = vi.fn()
      render(() =>
        h(Modal, { opened: true, onClose, title: 'Editor' }, () =>
          h(
            Popover,
            { defaultOpened: true, withinPortal, transitionProps: { duration: 0 } },
            {
              default: () => [
                h(Popover.Target, null, () => h('button', { type: 'button' }, 'test-target')),
                h(Popover.Dropdown, null, () => [
                  h('div', 'test-dropdown'),
                  h('input', { 'aria-label': '1' }),
                ]),
              ],
            },
          ),
        ),
      )

      const input = getByRole('textbox', { name: '1' })
      await userEvent.click(input)
      await userEvent.keyboard(input, 'Escape')
      await waitFor(() => expect(queryAllByText('test-dropdown')).toHaveLength(0))
      expect(onClose).not.toHaveBeenCalled()

      const heading = getByRole('heading', { name: 'Editor' })
      await userEvent.click(heading)
      await userEvent.keyboard(heading, 'Escape')
      expect(onClose).toHaveBeenCalledTimes(1)
    },
  )

  it.each([true, false])(
    'does not dismiss a dropdown when Escape is pressed in its nested modal (withinPortal=%s)',
    async (withinPortal) => {
      const modalClose = vi.fn()
      const popoverClose = vi.fn()
      render(() =>
        h(
          Popover,
          {
            defaultOpened: true,
            onClose: popoverClose,
            closeOnClickOutside: false,
            withinPortal: false,
          },
          {
            default: () => [
              h(Popover.Target, null, () => h('button', { type: 'button' }, 'Actions')),
              h(Popover.Dropdown, null, () =>
                h(
                  Modal,
                  { opened: true, onClose: modalClose, title: 'Confirmation', withinPortal },
                  () => h('input', { 'aria-label': 'Confirm name' }),
                ),
              ),
            ],
          },
        ),
      )

      const input = getByRole('textbox', { name: 'Confirm name' })
      await userEvent.click(input)
      await userEvent.keyboard(input, 'Escape')
      expect(modalClose).toHaveBeenCalledTimes(1)
      expect(popoverClose).not.toHaveBeenCalled()
    },
  )
})
