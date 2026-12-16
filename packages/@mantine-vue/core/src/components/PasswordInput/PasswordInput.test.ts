import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import {
  fireEvent,
  getByLabelText,
  getByRole,
  inputDefaultProps,
  inputStylesApiSelectors,
  render,
  tests,
  userEvent,
} from '@mantine-vue-tests/core'
import { provideInputWrapperContext, useInputWrapperContext } from '../Input'
import { PasswordInput, PasswordToggleIcon } from './index'

/** Renders inside `MantineProvider` and returns the Vue Test Utils wrapper. */
function withProvider(component: any) {
  return render(() => component()).wrapper
}

const toggle = () => getByRole('button', { name: 'Toggle password visibility' })
const passwordInput = () => getByLabelText('Password') as HTMLInputElement
const query = (selector: string) => document.querySelector(selector)

/** Keyboard activation of a focused native button: keydown, then the click the browser fires. */
async function pressOnButton(button: HTMLElement, key: string) {
  await fireEvent.keyDown(button, { key })
  await fireEvent.click(button)
  await fireEvent.keyUp(button, { key })
}

describe('@mantine-vue/core/PasswordInput', () => {
  tests.itSupportsVModel({ component: PasswordInput, selector: 'input', kind: 'text' })

  tests.itSupportsSystemProps({
    component: PasswordInput,
    props: inputDefaultProps,
    varsResolver: true,
    displayName: 'PasswordInput',
    stylesApiSelectors: [...inputStylesApiSelectors],
    providerStylesApi: false,
  })

  tests.itSupportsInputProps({
    component: PasswordInput,
    props: inputDefaultProps,
    selector: 'input',
  })

  tests.itSupportsSharedInputDefaults({
    component: PasswordInput,
    props: inputDefaultProps,
    componentName: 'PasswordInput',
  })

  it('sets aria-pressed="false" on visibility toggle button when password is hidden', () => {
    render(() => h(PasswordInput, { label: 'Password' }))
    expect(toggle().getAttribute('aria-pressed')).toBe('false')
  })

  it('sets aria-pressed="true" on visibility toggle button when password is visible', () => {
    render(() => h(PasswordInput, { label: 'Password', defaultVisible: true }))
    expect(toggle().getAttribute('aria-pressed')).toBe('true')
  })

  it('toggles aria-pressed attribute when visibility toggle button is clicked', async () => {
    render(() => h(PasswordInput, { label: 'Password' }))
    expect(toggle().getAttribute('aria-pressed')).toBe('false')

    await userEvent.click(toggle())
    expect(toggle().getAttribute('aria-pressed')).toBe('true')

    await userEvent.click(toggle())
    expect(toggle().getAttribute('aria-pressed')).toBe('false')
  })

  it('allows aria-pressed to be overridden via visibilityToggleButtonProps', () => {
    render(() =>
      h(PasswordInput, {
        label: 'Password',
        visibilityToggleButtonProps: {
          'aria-label': 'Toggle password visibility',
          'aria-pressed': 'mixed',
        },
      }),
    )
    expect(toggle().getAttribute('aria-pressed')).toBe('mixed')
  })

  it('toggles input type from password to text when visibility is toggled', async () => {
    render(() => h(PasswordInput, { label: 'Password' }))
    expect(passwordInput().type).toBe('password')

    await userEvent.click(toggle())
    expect(passwordInput().type).toBe('text')

    await userEvent.click(toggle())
    expect(passwordInput().type).toBe('password')
  })

  it('supports controlled visible prop', async () => {
    const { rerender } = render(() => h(PasswordInput, { label: 'Password', visible: false }))
    expect(passwordInput().getAttribute('type')).toBe('password')
    expect(toggle().getAttribute('aria-pressed')).toBe('false')

    await rerender(() => h(PasswordInput, { label: 'Password', visible: true }))
    expect(passwordInput().getAttribute('type')).toBe('text')
    expect(toggle().getAttribute('aria-pressed')).toBe('true')
  })

  it('supports defaultVisible prop for uncontrolled mode', () => {
    render(() => h(PasswordInput, { label: 'Password', defaultVisible: true }))
    expect(passwordInput().type).toBe('text')
  })

  it('passes visibilityToggleButtonProps to toggle button', () => {
    render(() =>
      h(PasswordInput, {
        label: 'Password',
        visibilityToggleButtonProps: {
          'aria-label': 'Custom toggle label',
          'data-testid': 'custom-toggle-button',
          class: 'custom-class',
        },
      }),
    )
    const button = query('[data-testid="custom-toggle-button"]')!
    expect(button.getAttribute('aria-label')).toBe('Custom toggle label')
    expect(button.classList.contains('custom-class')).toBe(true)
  })

  it('hides visibility toggle when rightSection prop is provided', () => {
    render(() =>
      h(PasswordInput, {
        label: 'Password',
        rightSection: h('span', { 'data-testid': 'custom-right-section' }, 'Custom'),
        visibilityToggleButtonProps: {
          'aria-label': 'Toggle password visibility',
          'data-testid': 'toggle-visibility-button',
        },
      }),
    )

    expect(query('[data-testid="custom-right-section"]')).not.toBeNull()
    expect(query('[data-testid="toggle-visibility-button"]')).toBeNull()
  })

  it('disables visibility toggle button when disabled prop is set', () => {
    render(() => h(PasswordInput, { label: 'Password', disabled: true }))
    expect((toggle() as HTMLButtonElement).disabled).toBe(true)
  })

  it('excludes visibility toggle button from tab order by default', () => {
    render(() => h(PasswordInput, { label: 'Password' }))
    expect(toggle().getAttribute('tabindex')).toBe('-1')
  })

  it('includes visibility toggle button in tab order with visibilityToggleFocusable prop', () => {
    render(() => h(PasswordInput, { label: 'Password', visibilityToggleFocusable: true }))
    expect(toggle().getAttribute('tabindex')).toBe('0')
  })

  it('allows tabindex to be overridden via visibilityToggleButtonProps', () => {
    render(() =>
      h(PasswordInput, {
        label: 'Password',
        visibilityToggleFocusable: true,
        visibilityToggleButtonProps: { tabindex: -1 },
      }),
    )
    expect(toggle().getAttribute('tabindex')).toBe('-1')
  })

  it('toggles visibility when Space is pressed on focused visibility toggle button', async () => {
    render(() => h(PasswordInput, { label: 'Password', visibilityToggleFocusable: true }))
    toggle().focus()

    await pressOnButton(toggle(), ' ')
    expect(passwordInput().type).toBe('text')

    await pressOnButton(toggle(), ' ')
    expect(passwordInput().type).toBe('password')
  })

  it('toggles visibility when Enter is pressed on focused visibility toggle button', async () => {
    render(() => h(PasswordInput, { label: 'Password', visibilityToggleFocusable: true }))
    toggle().focus()

    await pressOnButton(toggle(), 'Enter')
    expect(passwordInput().type).toBe('text')

    await pressOnButton(toggle(), 'Enter')
    expect(passwordInput().type).toBe('password')
  })

  it('forwards dir to the input wrapper when it overrides parent direction (#8905)', () => {
    const { container } = render(() =>
      h('div', { dir: 'rtl' }, [
        h(PasswordInput, { dir: 'ltr', 'aria-label': 'password', rightSection: 'X' }),
      ]),
    )

    expect(container.querySelector('.mantine-Input-wrapper')!.getAttribute('dir')).toBe('ltr')
    expect(container.querySelector('input')!.getAttribute('dir')).toBe('ltr')
  })

  it('sets aria-describedby from description and error', () => {
    render(() =>
      h(PasswordInput, { label: 'Password', description: 'Description', error: 'Error' }),
    )
    const describedBy = passwordInput().getAttribute('aria-describedby')!.split(/\s+/)
    expect(describedBy).toHaveLength(2)
    expect(describedBy.map((id) => document.getElementById(id)?.textContent)).toEqual([
      'Error',
      'Description',
    ])
  })

  it('takes aria-describedby from InputWrapperContext', () => {
    const DescribedBy = defineComponent({
      setup(_, { slots }) {
        const ctx = useInputWrapperContext()
        provideInputWrapperContext({ ...ctx, describedBy: 'field-help' })
        return () => slots.default?.()
      },
    })

    render(() =>
      h(PasswordInput, {
        label: 'Password',
        description: 'Description',
        inputContainer: (children: any) => h(DescribedBy, null, () => children),
      }),
    )

    expect(passwordInput().getAttribute('aria-describedby')).toBe('field-help')
  })

  it('displays loader with loaderProps when loading prop is set', () => {
    const { container } = render(() =>
      h(PasswordInput, { loading: true, loaderProps: { class: 'test-loader' } }),
    )
    expect(container.querySelector('.test-loader')).not.toBeNull()
    expect(container.querySelector('input')!.hasAttribute('loading')).toBe(false)
  })

  it('toggles password visibility and calls onVisibilityChange', async () => {
    const onVisibilityChange = vi.fn()
    const wrapper = withProvider(() =>
      h(PasswordInput, {
        id: 'password',
        label: 'Password',
        defaultVisible: false,
        'onUpdate:visible': onVisibilityChange,
        value: 'secret',
      }),
    )

    expect(wrapper.find('input').attributes('type')).toBe('password')
    await wrapper.find('[aria-label="Toggle password visibility"]').trigger('mousedown')
    expect(onVisibilityChange).toHaveBeenCalledWith(true)
    expect(wrapper.find('input').attributes('type')).toBe('text')
  })

  it('supports controlled password visibility and custom icon', async () => {
    const onVisibilityChange = vi.fn()
    const wrapper = withProvider(() =>
      h(PasswordInput, {
        visible: true,
        'onUpdate:visible': onVisibilityChange,
        visibilityToggleIcon: (props: any) =>
          h('span', { class: 'custom-icon' }, props.reveal ? 'hide' : 'show'),
      }),
    )

    expect(wrapper.find('input').attributes('type')).toBe('text')
    expect(wrapper.find('.custom-icon').text()).toBe('hide')
    await wrapper.find('[aria-label="Toggle password visibility"]').trigger('mousedown')
    expect(onVisibilityChange).toHaveBeenCalledWith(false)
    expect(wrapper.find('input').attributes('type')).toBe('text')
  })

  it('exposes PasswordToggleIcon', () => {
    expect(PasswordToggleIcon).toBeTruthy()
  })

  describe('Vue-specific behavior (#visibilityToggleIcon slot)', () => {
    function withSlots(props: Record<string, any>, slots: Record<string, any>) {
      return render(() => h(PasswordInput, props, slots)).wrapper
    }

    it('passes the reveal payload to the #visibilityToggleIcon slot', async () => {
      const wrapper = withSlots(
        {},
        {
          visibilityToggleIcon: ({ reveal }: { reveal: boolean }) =>
            h('span', { class: 'slot-toggle' }, reveal ? 'visible' : 'hidden'),
        },
      )
      expect(wrapper.find('.slot-toggle').text()).toBe('hidden')

      await wrapper.find('button').trigger('mousedown')
      expect(wrapper.find('.slot-toggle').text()).toBe('visible')
    })

    it('gives the #visibilityToggleIcon slot precedence over the visibilityToggleIcon prop', () => {
      const wrapper = withSlots(
        { visibilityToggleIcon: { render: () => h('span', { class: 'prop-toggle' }) } },
        { visibilityToggleIcon: () => h('span', { class: 'slot-toggle' }) },
      )
      expect(wrapper.find('.slot-toggle').exists()).toBe(true)
      expect(wrapper.find('.prop-toggle').exists()).toBe(false)
    })
  })
})
