import { describe, expect, it } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { inputDefaultProps, inputStylesApiSelectors, render, tests } from '@mantine-vue-tests/core'
import { PasswordInput } from '../PasswordInput'
import { TextInput } from './TextInput'

const defaultProps = {
  ...inputDefaultProps,
}

describe('@mantine-vue/core/TextInput', () => {
  tests.itSupportsVModel({ component: TextInput, selector: 'input', kind: 'text' })

  tests.itSupportsSystemProps({
    component: TextInput,
    props: defaultProps,
    displayName: 'TextInput',
    stylesApiSelectors: [...inputStylesApiSelectors],
  })

  tests.itSupportsInputProps({
    component: TextInput,
    props: defaultProps,
    selector: 'input',
  })

  tests.itSupportsSharedInputDefaults({
    component: TextInput,
    props: defaultProps,
    componentName: 'TextInput',
  })

  tests.itSupportsConditionalSlots({
    component: TextInput,
    slots: ['label', 'description', 'error', 'leftSection', 'rightSection'],
  })

  it('toggles a section slot rendered with v-if on the slot template', async () => {
    const loading = ref(false)
    const Demo = {
      components: { TextInput },
      setup: () => ({ loading }),
      template: `
        <TextInput>
          <template v-if="loading" #rightSection><i class="loader" /></template>
        </TextInput>
      `,
    }
    const { container } = render(() => h(Demo))
    const loader = () => container.querySelector('[data-position="right"] .loader')

    expect(loader()).toBeNull()
    loading.value = true
    await nextTick()
    expect(loader()).not.toBeNull()
    loading.value = false
    await nextTick()
    expect(loader()).toBeNull()
    expect(container.querySelector('[data-position="right"]')).toBeNull()
  })

  describe('Vue-specific behavior', () => {
    function withProvider(component: any, props?: Record<string, any>, slots?: any): any {
      if (props === undefined && typeof component === 'function' && !component.name) {
        return render(() => component()).wrapper
      }
      return render(() => h(component, props ?? {}, slots)).wrapper
    }

    it('renders TextInput through InputBase with wrapper props', () => {
      const wrapper = withProvider(() =>
        h(TextInput, {
          id: 'text-input',
          label: 'Text label',
          description: 'Text description',
          error: 'Text error',
          required: true,
          placeholder: 'Type here',
        }),
      )

      const input = wrapper.find('input')
      expect(wrapper.text()).toContain('Text label *')
      expect(wrapper.text()).toContain('Text description')
      expect(wrapper.text()).toContain('Text error')
      expect(input.attributes('id')).toBe('text-input')
      expect(input.attributes('aria-describedby')).toBe('text-input-error text-input-description')
      expect(input.attributes('placeholder')).toBe('Type here')
    })
    it('applies TextInput class, style and style props to the InputWrapper root', () => {
      const wrapper = withProvider(() =>
        h(TextInput, { class: 'search', style: { marginBottom: '1rem' }, pt: 7 }),
      )
      const root = wrapper.find('.mantine-InputWrapper-root')
      const input = wrapper.find('input')

      expect(root.classes()).toContain('search')
      expect(root.attributes('style')).toContain('padding-top')
      expect(root.attributes('style')).toContain('margin-bottom: 1rem')
      expect(input.classes()).not.toContain('search')
      expect(input.attributes('style') ?? '').not.toContain('padding-top')
      expect(input.attributes('style') ?? '').not.toContain('margin-bottom')
    })
    it('TextInput: forwards label and section slots through InputBase', () => {
      const wrapper = withProvider(
        TextInput,
        {},
        {
          label: () => h('span', { class: 'slot-label' }, 'Email'),
          leftSection: () => h('span', { class: 'slot-left' }, '@'),
        },
      )
      expect(wrapper.find('.slot-label').exists()).toBe(true)
      expect(wrapper.find('.slot-left').exists()).toBe(true)
    })

    it('does not set error state for empty string error props', () => {
      const wrapper = withProvider(() =>
        h('div', [
          h(TextInput, { id: 'text-input-empty-error', error: '', label: 'Text input' }),
          h(PasswordInput, {
            id: 'password-input-empty-error',
            error: '',
            label: 'Password input',
          }),
        ]),
      )

      const textInput = wrapper.find('#text-input-empty-error')
      const passwordInput = wrapper.find('#password-input-empty-error')

      expect(textInput.attributes('data-error')).toBeUndefined()
      expect(textInput.attributes('aria-invalid')).toBeUndefined()
      expect(passwordInput.attributes('data-invalid')).toBeUndefined()
      expect(wrapper.find('.mantine-InputWrapper-error').exists()).toBe(false)
    })

    it('preserves explicit boolean error state', () => {
      const wrapper = withProvider(() =>
        h(TextInput, { id: 'text-input-boolean-error', error: true, label: 'Text input' }),
      )

      const input = wrapper.find('#text-input-boolean-error')

      expect(input.attributes('data-error')).toBeDefined()
      expect(input.attributes('aria-invalid')).toBe('true')
    })
  })
})
