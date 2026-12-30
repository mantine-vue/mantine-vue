import { describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import {
  getByLabelText,
  getByRole,
  getByText,
  render,
  tests,
  userEvent,
} from '@mantine-vue-tests/core'
import { DEFAULT_THEME } from '../../core'
import { Radio } from './Radio'
import { RadioGroup } from './RadioGroup/RadioGroup'

const defaultProps = {
  defaultChecked: true,
  label: 'test-label',
  description: 'test-description',
  error: 'test-error',
}

const radio = () => getByRole('radio') as HTMLInputElement
const getRoot = (container: Element) =>
  container.querySelector('.mantine-Radio-root') as HTMLElement

describe('@mantine-vue/core/Radio', () => {
  tests.itSupportsSystemProps({
    component: Radio,
    props: defaultProps,
    varsResolver: true,
    displayName: 'Radio',
    stylesApiSelectors: [
      'root',
      'body',
      'description',
      'error',
      'icon',
      'inner',
      'radio',
      'label',
      'labelWrapper',
    ],
  })

  it('exposes RadioGroup as a static component', () => {
    expect(Radio.Group).toBe(RadioGroup)
  })

  it('has aria-describedby attribute with id of description element', () => {
    render(() => h(Radio, { description: 'test-description' }))
    expect(radio().getAttribute('aria-describedby')).toBe(getByText('test-description').id)
  })

  it('has aria-describedby attribute with id of error element', () => {
    render(() => h(Radio, { error: 'test-error' }))
    expect(radio().getAttribute('aria-describedby')).toBe(getByText('test-error').id)
  })

  it('has aria-describedby attribute with description and error ids', () => {
    render(() => h(Radio, { description: 'test-description', error: 'test-error' }))
    const description = getByText('test-description')
    const error = getByText('test-error')
    expect(radio().getAttribute('aria-describedby')).toBe(`${description.id} ${error.id}`)
  })

  it('merges user-supplied aria-describedby with description and error ids', () => {
    render(() =>
      h(Radio, {
        description: 'test-description',
        error: 'test-error',
        'aria-describedby': 'extra-id',
      }),
    )
    const description = getByText('test-description')
    const error = getByText('test-error')
    expect(radio().getAttribute('aria-describedby')).toBe(`${description.id} ${error.id} extra-id`)
  })

  it('does not link aria-describedby to error when error is a boolean', () => {
    render(() => h(Radio, { error: true }))
    expect(radio().hasAttribute('aria-describedby')).toBe(false)
  })

  it('supports rootRef', () => {
    const element = ref<HTMLElement | null>(null)
    render(() => h(Radio, { ...defaultProps, rootRef: element }))
    expect(element.value).toBeInstanceOf(HTMLDivElement)
  })

  it('does not log controlled/uncontrolled warning inside controlled Radio.Group', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    try {
      const value = ref('first')
      render(() =>
        h(
          Radio.Group,
          { modelValue: value.value, onChange: (next: string) => (value.value = next) },
          () => [
            h(Radio, { value: 'first', label: 'First' }),
            h(Radio, { value: 'second', label: 'Second' }),
          ],
        ),
      )
      await userEvent.click(getByLabelText('Second'))

      expect(value.value).toBe('second')
      expect(warnSpy).not.toHaveBeenCalled()
      expect(errorSpy).not.toHaveBeenCalled()
    } finally {
      warnSpy.mockRestore()
      errorSpy.mockRestore()
    }
  })

  it('resolves light variant colors for theme colors', () => {
    const { container } = render(() => h(Radio, { variant: 'light', color: 'blue' }))
    const root = getRoot(container)
    expect(root.getAttribute('data-variant')).toBe('light')
    expect(root.style.getPropertyValue('--radio-bg')).toBe('var(--mantine-color-blue-light)')
    expect(root.style.getPropertyValue('--radio-color')).toBe(
      'var(--mantine-color-blue-light-color)',
    )
    expect(root.style.getPropertyValue('--radio-icon-color')).toBe(
      'var(--mantine-color-blue-light-color)',
    )
  })

  it('resolves light variant colors for css colors', () => {
    const { container } = render(() => h(Radio, { variant: 'light', color: '#e64980' }))
    const root = getRoot(container)
    const background = root.style.getPropertyValue('--radio-bg')
    expect(background).toContain('rgba(')
    expect(background).not.toBe(root.style.getPropertyValue('--radio-icon-color'))
    expect(root.style.getPropertyValue('--radio-icon-color')).toBe('#e64980')
  })

  it('resolves light variant colors for theme colors with shade', () => {
    const { container } = render(() => h(Radio, { variant: 'light', color: 'grape.7' }))
    const root = getRoot(container)
    const background = root.style.getPropertyValue('--radio-bg')
    expect(background).not.toBe('grape')
    expect(background).toBe(DEFAULT_THEME.colors.grape[7])
    expect(root.style.getPropertyValue('--radio-icon-color')).toBe(
      'var(--mantine-color-grape-light-color)',
    )
  })

  it('prefers iconColor over light variant icon color', () => {
    const { container } = render(() =>
      h(Radio, { variant: 'light', color: '#e64980', iconColor: 'red' }),
    )
    expect(getRoot(container).style.getPropertyValue('--radio-icon-color')).toBe(
      'var(--mantine-color-red-filled)',
    )
  })

  it('does not check controlled radio on click when readOnly is set', async () => {
    const spy = vi.fn()
    render(() =>
      h(Radio, {
        checked: false,
        readOnly: true,
        onChange: spy,
        value: 'a',
        'aria-label': 'readonly',
      }),
    )
    const input = getByLabelText('readonly') as HTMLInputElement
    expect(input.hasAttribute('readonly')).toBe(true)

    await userEvent.click(input)
    expect(input.checked).toBe(false)
    expect(spy).not.toHaveBeenCalled()
  })

  it('does not check uncontrolled radio on click when readOnly is set', async () => {
    const spy = vi.fn()
    render(() => h(Radio, { readOnly: true, onChange: spy, value: 'a', 'aria-label': 'readonly' }))
    const input = getByLabelText('readonly') as HTMLInputElement

    await userEvent.click(input)
    expect(input.checked).toBe(false)
    expect(spy).not.toHaveBeenCalled()
  })

  it('keeps controlled readOnly radio in sync with external value changes after a click', async () => {
    const checked = ref(false)
    render(() =>
      h('div', [
        h(Radio, { checked: checked.value, readOnly: true, value: 'a', 'aria-label': 'readonly' }),
        h('button', { type: 'button', onClick: () => (checked.value = !checked.value) }, 'toggle'),
      ]),
    )
    const input = getByLabelText('readonly') as HTMLInputElement

    await userEvent.click(input)
    expect(input.checked).toBe(false)

    await userEvent.click(getByText('toggle'))
    expect(input.checked).toBe(true)

    await userEvent.click(getByText('toggle'))
    expect(input.checked).toBe(false)
  })

  it('does not change Radio.Group value when a readOnly radio is clicked', async () => {
    const spy = vi.fn()
    render(() =>
      h(RadioGroup, { modelValue: null, onChange: spy }, () =>
        h(Radio, { value: 'test-value', readOnly: true, 'aria-label': 'readonly' }),
      ),
    )

    await userEvent.click(getByLabelText('readonly'))
    expect(spy).not.toHaveBeenCalled()
    expect((getByLabelText('readonly') as HTMLInputElement).checked).toBe(false)
  })

  describe('Vue-specific behavior', () => {
    function withProvider(component: any, props?: Record<string, any>, slots?: any) {
      return render(props === undefined ? () => component() : () => h(component, props, slots))
        .wrapper
    }

    function renderModel<T>(component: any, initialValue: T, props: Record<string, any> = {}) {
      const value = ref(initialValue)
      const onChange = vi.fn()
      const { wrapper } = render(() =>
        h(component, {
          ...props,
          modelValue: value.value,
          'onUpdate:modelValue': (nextValue: T) => (value.value = nextValue),
          onChange,
        }),
      )
      return { onChange, value, wrapper }
    }

    it('Radio: prop label with scoped icon slot', () => {
      const wrapper = withProvider(
        Radio,
        { label: 'Option A' },
        {
          icon: () => h('span', { class: 'slot-icon' }, 'dot'),
        },
      )
      expect(wrapper.text()).toContain('Option A')
      expect(wrapper.find('.slot-icon').exists()).toBe(true)
    })
    it('renders Radio with checked state and custom icon', () => {
      const wrapper = withProvider(() =>
        h(Radio, {
          id: 'radio',
          label: 'Radio label',
          checked: true,
          value: 'radio-value',
          icon: (attrs: any) =>
            h('span', { ...attrs, class: ['custom-radio-icon', attrs.class] }, 'dot'),
        }),
      )
      const input = wrapper.find('input[type="radio"]')

      expect(input.element.checked).toBe(true)
      expect(input.attributes('value')).toBe('radio-value')
      expect(wrapper.find('.custom-radio-icon').text()).toBe('dot')
    })
    it('Radio.Group controls checked child, shared name and changes value', async () => {
      const onChange = vi.fn()
      const wrapper = withProvider(() =>
        h(RadioGroup, { defaultValue: 'first', name: 'radios', onChange }, () => [
          h(Radio, { value: 'first', label: 'First' }),
          h(Radio, { value: 'second', label: 'Second' }),
        ]),
      )
      const radios = wrapper.findAll('input[type="radio"]')

      expect(radios[0].element.checked).toBe(true)
      expect(radios[0].attributes('name')).toBe('radios')
      expect(radios[1].attributes('name')).toBe('radios')

      await radios[1].setValue(true)

      expect(onChange).toHaveBeenLastCalledWith('second')
      expect(wrapper.findAll('input[type="radio"]')[1].element.checked).toBe(true)
    })
    it('binds Radio boolean state and emits a raw boolean', async () => {
      const { onChange, value, wrapper } = renderModel(Radio, false, {
        label: 'Radio',
        value: 'radio',
      })
      const input = wrapper.get('input[type="radio"]')

      await input.setValue(true)
      expect(value.value).toBe(true)
      expect(onChange).toHaveBeenLastCalledWith(true)

      value.value = false
      await nextTick()
      expect((input.element as HTMLInputElement).checked).toBe(false)
    })
  })

  it('centers only the default icon with the dot wrapper', () => {
    const { container } = render(() => [
      h(Radio),
      h(Radio, { icon: (props: any) => h('i', props) } as any),
      h(Radio, { unstyled: true }),
    ])
    const [base, custom, unstyled] = Array.from(container.querySelectorAll('input'))
    expect(base.nextElementSibling!.matches('[data-radio-dot]')).toBe(true)
    expect(base.nextElementSibling!.querySelector('.mantine-Radio-icon')).toBeTruthy()
    expect(custom.nextElementSibling!.tagName).toBe('I')
    expect(unstyled.nextElementSibling!.tagName.toLowerCase()).toBe('svg')
  })

  it('sets icon padding only for sizes with known icon size', () => {
    const { container } = render(() => [h(Radio, { size: 'lg' }), h(Radio, { size: '40px' })])
    const padding = Array.from(container.querySelectorAll<HTMLElement>('.mantine-Radio-root')).map(
      (root) => root.style.getPropertyValue('--radio-icon-padding'),
    )
    expect(padding).toEqual(['var(--radio-icon-padding-lg)', '0px'])
  })
})
