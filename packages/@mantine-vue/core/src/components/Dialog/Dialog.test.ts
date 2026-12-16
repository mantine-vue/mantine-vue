import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { getByRole, render, tests, userEvent } from '@mantine-vue-tests/core'
import { Dialog } from './index'

const defaultProps = {
  opened: true,
  withinPortal: false,
  withCloseButton: true,
  transitionProps: { duration: 0, transition: 'fade' },
}

describe('@mantine-vue/core/Dialog', () => {
  tests.itSupportsSystemProps({
    component: Dialog,
    props: defaultProps,
    slots: { default: () => 'test-dialog' },
    varsResolver: true,
    children: true,
    displayName: 'Dialog',
    stylesApiSelectors: ['root', 'closeButton'],
    selector: '.mantine-Dialog-root',
  })

  it('calls onClose when the close button is clicked', async () => {
    const spy = vi.fn()
    render(() => h(Dialog, { opened: true, withCloseButton: true, onClose: spy }))
    await userEvent.click(getByRole('button'))
    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('sets size variable', () => {
    const { container } = render(() => h(Dialog, { ...defaultProps, size: 'lg' }, () => 'content'))
    expect(container.querySelector('.mantine-Dialog-root')!.getAttribute('style')).toContain(
      '--dialog-size: var(--dialog-size-lg)',
    )
  })

  it('does not render dialog content when closed without keepMounted', () => {
    const { container } = render(() =>
      h(Dialog, { ...defaultProps, opened: false }, () => 'Hidden'),
    )
    expect(container.textContent).not.toContain('Hidden')
  })

  it('does not render closed dialog content outside the test environment', () => {
    const { container } = render(
      () => h(Dialog, { ...defaultProps, opened: false }, () => 'Transition hidden'),
      undefined,
      { env: 'default' },
    )
    expect(container.textContent).not.toContain('Transition hidden')
  })
})
