import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { getByRole, render, tests, userEvent } from '@mantine-vue-tests/core'
import { Toggle } from './Toggle'

const defaultSlots = { default: () => 'Test' }

const button = () => getByRole('button')

describe('@mantine-vue/core/Toggle', () => {
  tests.itSupportsSystemProps({
    component: Toggle,
    props: {},
    slots: defaultSlots,
    children: true,
    displayName: 'Toggle',
    stylesApiSelectors: ['root'],
    selector: '.mantine-Toggle-root',
  })

  it('renders as button by default', () => {
    render(() => h(Toggle, null, () => 'Click'))
    expect(getByRole('button', { name: 'Click' })).toBeTruthy()
  })

  it('applies data-active when active is true', () => {
    render(() => h(Toggle, { active: true }, () => 'Click'))
    expect(button().hasAttribute('data-active')).toBe(true)
  })

  it('does not apply data-active when active is false', () => {
    render(() => h(Toggle, null, () => 'Click'))
    expect(button().hasAttribute('data-active')).toBe(false)
  })

  it('toggles aria-pressed on click in uncontrolled mode and calls onActiveChange', async () => {
    const spy = vi.fn()
    render(() => h(Toggle, { onActiveChange: spy }, () => 'Click'))
    expect(button().getAttribute('aria-pressed')).toBe('false')

    await userEvent.click(button())
    expect(button().getAttribute('aria-pressed')).toBe('true')
    expect(button().hasAttribute('data-active')).toBe(true)
    expect(spy).toHaveBeenLastCalledWith(true)

    await userEvent.click(button())
    expect(button().getAttribute('aria-pressed')).toBe('false')
    expect(button().hasAttribute('data-active')).toBe(false)
    expect(spy).toHaveBeenLastCalledWith(false)
  })

  it('supports defaultActive', () => {
    render(() => h(Toggle, { defaultActive: true }, () => 'Click'))
    expect(button().getAttribute('aria-pressed')).toBe('true')
  })

  it('does not change active state on click in controlled mode but calls onActiveChange', async () => {
    const spy = vi.fn()
    render(() => h(Toggle, { active: false, onActiveChange: spy }, () => 'Click'))
    await userEvent.click(button())
    expect(button().getAttribute('aria-pressed')).toBe('false')
    expect(spy).toHaveBeenCalledWith(true)
  })

  it('applies disabled attribute', () => {
    render(() => h(Toggle, { disabled: true }, () => 'Click'))
    expect((button() as HTMLButtonElement).disabled).toBe(true)
  })

  it('calls onClick when clicked', async () => {
    const spy = vi.fn()
    render(() => h(Toggle, { onClick: spy }, () => 'Click'))
    await userEvent.click(button())
    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('does not call onClick when disabled', async () => {
    const spy = vi.fn()
    render(() => h(Toggle, { disabled: true, onClick: spy }, () => 'Click'))
    await userEvent.click(button())
    expect(spy).not.toHaveBeenCalled()
  })

  it('ignores clicks and Enter and leaves the tab order when disabled as a non-button element', async () => {
    const onClick = vi.fn()
    const onActiveChange = vi.fn()
    render(() =>
      h(
        Toggle,
        { component: 'a', href: '#', disabled: true, onClick, onActiveChange },
        () => 'Link',
      ),
    )
    const link = getByRole('link', { name: 'Link' })
    expect(link.getAttribute('tabindex')).toBe('-1')
    expect(link.getAttribute('aria-disabled')).toBe('true')

    await userEvent.click(link)
    link.focus()
    await userEvent.keyboard(link, 'Enter')

    expect(onClick).not.toHaveBeenCalled()
    expect(onActiveChange).not.toHaveBeenCalled()
    expect(link.getAttribute('aria-pressed')).toBe('false')
  })

  it('keeps consumer tabIndex when not disabled', () => {
    render(() => h(Toggle, { tabindex: 0 }, () => 'Click'))
    expect(button().getAttribute('tabindex')).toBe('0')
  })

  it('applies data-auto-width when autoWidth is set', () => {
    render(() => h(Toggle, { autoWidth: true }, () => 'Click'))
    expect(button().hasAttribute('data-auto-width')).toBe(true)
  })

  describe('Vue-specific behavior', () => {
    function withProvider(component: any) {
      return render(() => h(component)).wrapper
    }

    it('updates uncontrolled state when clicked', async () => {
      const wrapper = withProvider(defineComponent({ render: () => h(Toggle, null, () => 'Bold') }))
      const button = wrapper.get('button')

      expect(button.attributes('aria-pressed')).toBe('false')
      await button.trigger('click')
      expect(button.attributes('aria-pressed')).toBe('true')
      expect(button.attributes('data-active')).toBe('true')
    })
    it('supports v-model:active', async () => {
      const Demo = defineComponent({
        setup() {
          const active = ref(false)
          return () =>
            h(Toggle, {
              active: active.value,
              'onUpdate:active': (value) => (active.value = value),
            })
        },
      })
      const wrapper = withProvider(Demo)
      await wrapper.get('button').trigger('click')
      expect(wrapper.get('button').attributes('aria-pressed')).toBe('true')
    })
  })
})
