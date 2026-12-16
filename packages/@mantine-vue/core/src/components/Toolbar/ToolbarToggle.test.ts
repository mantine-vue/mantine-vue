import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { getByRole, render, userEvent } from '@mantine-vue-tests/core'
import { Toolbar } from './Toolbar'

const renderToggles = (...toggles: Array<[Record<string, any> | null, string]>) =>
  render(() =>
    h(Toolbar, null, () => toggles.map(([props, label]) => h(Toolbar.Toggle, props, () => label))),
  )

describe('@mantine-vue/core/ToolbarToggle', () => {
  it('renders as a button', () => {
    renderToggles([null, 'Bold'])
    expect(getByRole('button', { name: 'Bold' })).toBeTruthy()
  })

  it('calls onClick when clicked', async () => {
    const spy = vi.fn()
    renderToggles([{ onClick: spy }, 'Bold'])
    await userEvent.click(getByRole('button', { name: 'Bold' }))
    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('does not call onClick when disabled', async () => {
    const spy = vi.fn()
    renderToggles([{ onClick: spy, disabled: true }, 'Bold'])
    await userEvent.click(getByRole('button', { name: 'Bold' }))
    expect(spy).not.toHaveBeenCalled()
  })

  it('applies data-disabled attribute when disabled', () => {
    renderToggles([{ disabled: true }, 'Bold'])
    expect(getByRole('button', { name: 'Bold' }).hasAttribute('data-disabled')).toBe(true)
  })

  it('sets aria-pressed and data-active when active is set', () => {
    renderToggles([{ active: true }, 'Bold'], [{ active: false }, 'Italic'])
    const bold = getByRole('button', { name: 'Bold' })
    const italic = getByRole('button', { name: 'Italic' })
    expect(bold.getAttribute('aria-pressed')).toBe('true')
    expect(bold.hasAttribute('data-active')).toBe(true)
    expect(italic.getAttribute('aria-pressed')).toBe('false')
    expect(italic.hasAttribute('data-active')).toBe(false)
  })

  it('does not set aria-pressed when active is not passed', () => {
    renderToggles([null, 'Bold'])
    expect(getByRole('button', { name: 'Bold' }).hasAttribute('aria-pressed')).toBe(false)
  })

  it('ignores clicks and Enter and leaves the tab order when disabled as a non-button element', async () => {
    const spy = vi.fn()
    renderToggles([{ component: 'a', href: '#', disabled: true, onClick: spy }, 'Link'])
    const link = getByRole('link', { name: 'Link' })
    expect(link.getAttribute('tabindex')).toBe('-1')
    expect(link.getAttribute('aria-disabled')).toBe('true')

    await userEvent.click(link)
    link.focus()
    await userEvent.keyboard(link, 'Enter')

    expect(spy).not.toHaveBeenCalled()
  })

  it('calls onClick when rendered as a non-button element and not disabled', async () => {
    const spy = vi.fn()
    renderToggles([{ component: 'a', href: '#', onClick: spy }, 'Link'])
    const link = getByRole('link', { name: 'Link' })
    expect(link.getAttribute('tabindex')).toBe('0')
    expect(link.hasAttribute('aria-disabled')).toBe(false)
    await userEvent.click(link)
    expect(spy).toHaveBeenCalledTimes(1)
  })
})
