import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import {
  getByRole,
  queryAllByRole,
  queryByText,
  render,
  tests,
  userEvent,
} from '@mantine-vue-tests/core'
import { ActionBar, ActionBarCloseButton, ActionBarDivider } from './index'

const defaultProps = {
  opened: true,
  withinPortal: false,
  transitionProps: { duration: 0, transition: 'fade' },
}

function renderActionBar(props: Record<string, any> = {}, children: () => any = () => 'content') {
  return render(() => h(ActionBar, { ...defaultProps, ...props }, children))
}

async function pressEscape() {
  await userEvent.keyboard(document.activeElement ?? document.body, 'Escape')
}

describe('@mantine-vue/core/ActionBar', () => {
  tests.itSupportsSystemProps({
    component: ActionBar,
    props: defaultProps,
    slots: { default: () => 'test-action-bar' },
    children: true,
    displayName: 'ActionBar',
    stylesApiSelectors: ['root'],
    selector: '.mantine-ActionBar-root',
  })

  it('renders children when opened is true', () => {
    renderActionBar({}, () => 'test-content')
    expect(queryByText('test-content')).not.toBe(null)
  })

  it('does not render children when opened is false', () => {
    renderActionBar({ opened: false }, () => 'test-content')
    expect(queryByText('test-content')).toBe(null)
  })

  it('calls onClose when ActionBar.CloseButton is clicked', async () => {
    const spy = vi.fn()
    renderActionBar({ onClose: spy }, () => h(ActionBar.CloseButton))
    await userEvent.click(getByRole('button'))
    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('calls onClose on Escape keydown when closeOnEscape is true', async () => {
    const spy = vi.fn()
    renderActionBar({ onClose: spy, closeOnEscape: true })
    await pressEscape()
    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('does not call onClose on Escape when closeOnEscape is false', async () => {
    const spy = vi.fn()
    renderActionBar({ onClose: spy, closeOnEscape: false })
    await pressEscape()
    expect(spy).not.toHaveBeenCalled()
  })

  it('renders ActionBar.Divider', () => {
    const { container } = renderActionBar({}, () => h(ActionBar.Divider))
    expect(container.querySelector('.mantine-ActionBar-divider')).not.toBe(null)
  })

  // The subtree stays mounted and is hidden.
  it('keeps children mounted and hides the bar when closed with keepMounted', async () => {
    const { container, rerender } = renderActionBar({ keepMounted: true }, () => 'kept-child')

    await rerender(() =>
      h(ActionBar, { ...defaultProps, opened: false, keepMounted: true }, () => 'kept-child'),
    )

    expect(queryByText('kept-child')).not.toBe(null)
    expect(container.querySelector<HTMLElement>('.mantine-ActionBar-root')!.style.display).toBe(
      'none',
    )
  })

  it('exposes the bar as a group and the divider as a separator', () => {
    renderActionBar({}, () => [h('div', 'content'), h(ActionBar.Divider)])

    expect(getByRole('group')).toBeTruthy()
    expect(getByRole('separator').getAttribute('aria-orientation')).toBe('vertical')
  })

  it('allows overriding the default roles', () => {
    renderActionBar({ role: 'toolbar' }, () => h(ActionBar.Divider, { role: 'presentation' }))

    expect(getByRole('toolbar')).toBeTruthy()
    expect(queryAllByRole('separator')).toHaveLength(0)
  })

  it('calls the given onClick before onClose on ActionBar.CloseButton', async () => {
    const calls: string[] = []
    renderActionBar({ onClose: () => calls.push('close') }, () =>
      h(ActionBar.CloseButton, { onClick: () => calls.push('click') }),
    )

    await userEvent.click(getByRole('button'))
    expect(calls).toStrictEqual(['click', 'close'])
  })

  it('forwards unstyled to ActionBar.CloseButton', async () => {
    const { rerender } = renderActionBar({}, () => h(ActionBar.CloseButton))
    expect(getByRole('button').className).toContain('mantine-focus-auto')

    await rerender(() =>
      h(ActionBar, { ...defaultProps, unstyled: true }, () => h(ActionBar.CloseButton)),
    )
    expect(getByRole('button').className).not.toContain('mantine-focus-auto')
  })

  it('exposes compound components', () => {
    expect(ActionBar.Divider).toBe(ActionBarDivider)
    expect(ActionBar.CloseButton).toBe(ActionBarCloseButton)
  })
})
