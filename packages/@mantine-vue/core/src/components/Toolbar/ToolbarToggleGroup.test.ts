import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { getByRole, render, userEvent } from '@mantine-vue-tests/core'
import { Toolbar } from './Toolbar'

const item = (value: string, label: string, props: Record<string, any> = {}) =>
  h(Toolbar.ToggleItem, { value, ...props }, () => label)

const boldItalic = () => [item('bold', 'Bold'), item('italic', 'Italic')]

const renderGroup = (groupProps: Record<string, any>, items: () => any = boldItalic) =>
  h(Toolbar, null, () => h(Toolbar.ToggleGroup, groupProps, items))

const button = (name: string) => getByRole('button', { name })
const pressed = (name: string) => button(name).getAttribute('aria-pressed')

describe('@mantine-vue/core/ToolbarToggleGroup', () => {
  it('renders toggle items', () => {
    render(() => renderGroup({ type: 'single' }))
    expect(button('Bold')).toBeTruthy()
    expect(button('Italic')).toBeTruthy()
  })

  it('supports single selection mode', async () => {
    const onChange = vi.fn()
    render(() => renderGroup({ type: 'single', onChange }))

    expect(pressed('Bold')).toBe('false')
    expect(pressed('Italic')).toBe('false')

    await userEvent.click(button('Bold'))
    expect(onChange).toHaveBeenLastCalledWith('bold')
    expect(pressed('Bold')).toBe('true')
    expect(pressed('Italic')).toBe('false')

    await userEvent.click(button('Italic'))
    expect(onChange).toHaveBeenLastCalledWith('italic')
    expect(pressed('Bold')).toBe('false')
    expect(pressed('Italic')).toBe('true')
  })

  it('supports multiple selection mode', async () => {
    const onChange = vi.fn()
    render(() => renderGroup({ type: 'multiple', defaultValue: ['bold'], onChange }))

    expect(pressed('Bold')).toBe('true')
    expect(pressed('Italic')).toBe('false')

    await userEvent.click(button('Italic'))
    expect(onChange).toHaveBeenLastCalledWith(['bold', 'italic'])
    expect(pressed('Bold')).toBe('true')
    expect(pressed('Italic')).toBe('true')

    await userEvent.click(button('Bold'))
    expect(onChange).toHaveBeenLastCalledWith(['italic'])
    expect(pressed('Bold')).toBe('false')
    expect(pressed('Italic')).toBe('true')
  })

  it('deselects in single mode when clicking active item', async () => {
    const onChange = vi.fn()
    render(() =>
      renderGroup({ type: 'single', defaultValue: 'bold', onChange }, () => item('bold', 'Bold')),
    )

    expect(pressed('Bold')).toBe('true')

    await userEvent.click(button('Bold'))
    expect(onChange).toHaveBeenCalledWith(null)
    expect(pressed('Bold')).toBe('false')
  })

  it('removes item from value in multiple mode when clicking active item', async () => {
    const onChange = vi.fn()
    render(() => renderGroup({ type: 'multiple', defaultValue: ['bold', 'italic'], onChange }))

    await userEvent.click(button('Bold'))
    expect(onChange).toHaveBeenCalledWith(['italic'])
    expect(pressed('Bold')).toBe('false')
    expect(pressed('Italic')).toBe('true')
  })

  it('supports controlled mode', async () => {
    const onChange = vi.fn()
    render(() => renderGroup({ type: 'single', modelValue: 'bold', onChange }))

    expect(button('Bold').hasAttribute('data-active')).toBe(true)
    expect(button('Italic').hasAttribute('data-active')).toBe(false)

    await userEvent.click(button('Italic'))
    expect(onChange).toHaveBeenCalledWith('italic')
    expect(pressed('Bold')).toBe('true')
    expect(pressed('Italic')).toBe('false')
  })

  it('does not throw when type changes from single to multiple in uncontrolled mode', async () => {
    const { rerender } = render(() => renderGroup({ type: 'single' }))

    await rerender(() => renderGroup({ type: 'multiple' }))

    expect(pressed('Bold')).toBe('false')

    await userEvent.click(button('Bold'))
    expect(pressed('Bold')).toBe('true')
  })

  it('keeps the first selected item when type changes from multiple to single in uncontrolled mode', async () => {
    const { rerender } = render(() =>
      renderGroup({ type: 'multiple', defaultValue: ['bold', 'italic'] }),
    )

    await rerender(() => renderGroup({ type: 'single' }))

    expect(pressed('Bold')).toBe('true')
    expect(pressed('Italic')).toBe('false')
  })

  it('applies vars and styles for the toggle selector to Toolbar.ToggleItem', () => {
    render(() =>
      h(
        Toolbar,
        {
          vars: () => ({ root: {}, toggle: { '--toolbar-toggle-active-bg': 'rgb(1, 2, 3)' } }),
          styles: { toggle: { fontSize: '17px' } },
        },
        () => h(Toolbar.ToggleGroup, { type: 'single' }, () => item('bold', 'Bold')),
      ),
    )
    expect(button('Bold').style.fontSize).toBe('17px')
    expect(button('Bold').style.getPropertyValue('--toolbar-toggle-active-bg')).toBe('rgb(1, 2, 3)')
  })

  it('disables all items when group disabled prop is set', () => {
    render(() => renderGroup({ type: 'single', disabled: true }, () => item('bold', 'Bold')))
    expect((button('Bold') as HTMLButtonElement).disabled).toBe(true)
  })

  it('disables individual items', () => {
    render(() =>
      renderGroup({ type: 'single' }, () => [
        item('bold', 'Bold', { disabled: true }),
        item('italic', 'Italic'),
      ]),
    )
    expect((button('Bold') as HTMLButtonElement).disabled).toBe(true)
    expect((button('Italic') as HTMLButtonElement).disabled).toBe(false)
  })

  it('sets data-auto-width on toggle items with autoWidth', () => {
    render(() =>
      renderGroup({ type: 'single' }, () => [
        item('save', 'Save', { autoWidth: true }),
        item('bold', 'Bold'),
      ]),
    )
    expect(button('Save').hasAttribute('data-auto-width')).toBe(true)
    expect(button('Bold').hasAttribute('data-auto-width')).toBe(false)
  })

  it('sets tabindex=-1 on disabled toggle items', () => {
    render(() =>
      h(Toolbar, null, () => [
        h(Toolbar.ToggleGroup, { type: 'single', disabled: true }, () => item('left', 'Left')),
        h(Toolbar.ToggleGroup, { type: 'single' }, () => [
          item('bold', 'Bold', { disabled: true }),
          item('italic', 'Italic'),
        ]),
      ]),
    )
    expect(button('Left').getAttribute('tabindex')).toBe('-1')
    expect(button('Bold').getAttribute('tabindex')).toBe('-1')
    expect(button('Italic').getAttribute('tabindex')).toBe('0')
  })
})
