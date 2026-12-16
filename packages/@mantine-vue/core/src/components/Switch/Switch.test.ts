import { describe, expect, it, vi } from 'vitest'
import { h, ref } from 'vue'
import { getByRole, getByText, render, tests, userEvent } from '@mantine-vue-tests/core'
import { Switch } from './Switch'
import { SwitchGroup } from './SwitchGroup/SwitchGroup'

const defaultProps = {
  label: 'test-label',
  description: 'test-description',
  error: 'test-error',
}

const switchInput = () => getByRole('switch') as HTMLInputElement

describe('@mantine-vue/core/Switch', () => {
  tests.itSupportsVModel({
    component: Switch,
    props: { label: 'Control', value: 'control' },
    selector: 'input[role="switch"]',
    kind: 'checked',
  })

  tests.itSupportsFocusEvents({ component: Switch, props: defaultProps, selector: 'input' })
  tests.itHandlesSwitchCheckboxState({ component: Switch, props: defaultProps })
  tests.itConnectsLabelAndInput({ component: Switch, props: defaultProps })
  tests.itSupportsSystemProps({
    component: Switch,
    props: defaultProps,
    varsResolver: true,
    displayName: 'Switch',
    stylesApiSelectors: [
      'root',
      'track',
      'trackLabel',
      'thumb',
      'input',
      'body',
      'labelWrapper',
      'label',
      'description',
      'error',
    ],
  })

  it('render thumb icon', () => {
    const { container } = render(() =>
      h(Switch, { thumbIcon: h('span', { class: 'thumb-crown' }) }),
    )
    expect(container.querySelectorAll('.thumb-crown')).toHaveLength(1)
  })

  it('render onLabel and offLabel if provided', () => {
    const { container: unChecked } = render(() =>
      h(Switch, { offLabel: h('span', { class: 'offLabel' }, 'Off') }),
    )
    const { container: checked } = render(() =>
      h(Switch, { checked: true, onLabel: h('span', { class: 'onLabel' }, 'On') }),
    )

    expect(checked.querySelectorAll('.onLabel')).toHaveLength(1)
    expect(unChecked.querySelectorAll('.offLabel')).toHaveLength(1)
  })

  it('sets disabled attribute on input based on disabled prop', () => {
    render(() => h(Switch, { disabled: true }))
    expect(switchInput().disabled).toBe(true)
  })

  it('has aria-describedby attribute with id of description element', () => {
    render(() => h(Switch, { description: 'test-description' }))
    expect(switchInput().getAttribute('aria-describedby')).toBe(getByText('test-description').id)
  })

  it('has aria-describedby attribute with id of error element', () => {
    render(() => h(Switch, { error: 'test-error' }))
    expect(switchInput().getAttribute('aria-describedby')).toBe(getByText('test-error').id)
  })

  it('has aria-describedby attribute with description and error ids', () => {
    render(() => h(Switch, { description: 'test-description', error: 'test-error' }))
    const description = getByText('test-description')
    const error = getByText('test-error')
    expect(switchInput().getAttribute('aria-describedby')).toBe(`${description.id} ${error.id}`)
  })

  it('merges user-supplied aria-describedby with description and error ids', () => {
    render(() =>
      h(Switch, {
        description: 'test-description',
        error: 'test-error',
        'aria-describedby': 'extra-id',
      }),
    )
    const description = getByText('test-description')
    const error = getByText('test-error')
    expect(switchInput().getAttribute('aria-describedby')).toBe(
      `${description.id} ${error.id} extra-id`,
    )
  })

  it('does not link aria-describedby to error when error is a boolean', () => {
    render(() => h(Switch, { error: true }))
    expect(switchInput().hasAttribute('aria-describedby')).toBe(false)
  })

  it('exposes SwitchGroup component', () => {
    expect(Switch.Group).toBe(SwitchGroup)
  })

  it('supports rootRef', () => {
    const rootRef = ref<HTMLDivElement | null>(null)
    render(() => h(Switch, { ...defaultProps, rootRef }))
    expect(rootRef.value).toBeInstanceOf(HTMLDivElement)
  })

  it('renders thumb indicator based on withThumbIndicator prop', () => {
    const { container: withIndicator } = render(() => h(Switch, { withThumbIndicator: true }))
    const { container: withoutIndicator } = render(() => h(Switch, { withThumbIndicator: false }))

    expect(withIndicator.querySelector('[data-with-thumb-indicator]')).not.toBe(null)
    expect(withoutIndicator.querySelector('[data-with-thumb-indicator]')).toBe(null)
  })

  it('ensures input is visible in DOM and accessibility tree with switch/checkbox semantics', async () => {
    render(() => h(Switch, { label: 'Enable' }))
    const input = getByRole('switch', { name: 'Enable' }) as HTMLInputElement

    expect(input.hidden).toBe(false)
    expect(input.getAttribute('aria-hidden')).toBe(null)
    expect(input.checked).toBe(false)

    await userEvent.click(input)
    expect(input.checked).toBe(true)
  })

  it('does not toggle controlled switch on click when readOnly is set', async () => {
    const spy = vi.fn()
    render(() =>
      h(Switch, { checked: false, readOnly: true, onChange: spy, 'aria-label': 'readonly' }),
    )
    const input = switchInput()

    await userEvent.click(input)
    expect(input.checked).toBe(false)
    expect(spy).not.toHaveBeenCalled()
  })

  it('does not toggle uncontrolled switch on click when readOnly is set', async () => {
    const spy = vi.fn()
    render(() =>
      h(Switch, { defaultChecked: true, readOnly: true, onChange: spy, 'aria-label': 'readonly' }),
    )
    const input = switchInput()

    await userEvent.click(input)
    expect(input.checked).toBe(true)
    expect(spy).not.toHaveBeenCalled()
  })

  it('keeps controlled readOnly switch in sync with external value changes after a click', async () => {
    const checked = ref(false)
    render(() => [
      h(Switch, { checked: checked.value, readOnly: true, 'aria-label': 'readonly' }),
      h('button', { type: 'button', onClick: () => (checked.value = !checked.value) }, 'toggle'),
    ])
    const input = switchInput()

    await userEvent.click(input)
    expect(input.checked).toBe(false)

    await userEvent.click(getByText('toggle'))
    expect(input.checked).toBe(true)

    await userEvent.click(input)
    expect(input.checked).toBe(true)

    await userEvent.click(getByText('toggle'))
    expect(input.checked).toBe(false)
  })

  it('does not change Switch.Group value when a readOnly switch is clicked', async () => {
    const spy = vi.fn()
    render(() =>
      h(Switch.Group, { modelValue: [], onChange: spy }, () =>
        h(Switch, { value: 'test-value', readOnly: true, 'aria-label': 'readonly' }),
      ),
    )

    await userEvent.click(switchInput())
    expect(spy).not.toHaveBeenCalled()
    expect(switchInput().checked).toBe(false)
  })

  describe('Vue-specific behavior', () => {
    function withProvider(component: any) {
      return render(() => component()).wrapper
    }

    it('toggles uncontrolled Switch and calls onChange', async () => {
      const onChange = vi.fn()
      const wrapper = withProvider(() =>
        h(Switch, {
          id: 'switch',
          label: 'Switch label',
          onLabel: 'on',
          offLabel: 'off',
          onChange,
        }),
      )
      const input = wrapper.find('input[role="switch"]')

      expect(input.element.checked).toBe(false)
      expect(wrapper.text()).toContain('off')

      await input.setValue(true)

      expect(onChange).toHaveBeenCalledTimes(1)
      expect(input.element.checked).toBe(true)
      expect(wrapper.text()).toContain('on')
    })
  })
})
