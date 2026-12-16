import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { inputDefaultProps, inputStylesApiSelectors, render, tests } from '@mantine-vue-tests/core'
import { Textarea } from './Textarea'

const defaultProps = {
  ...inputDefaultProps,
}

describe('@mantine-vue/core/Textarea', () => {
  tests.itSupportsVModel({ component: Textarea, selector: 'textarea', kind: 'text' })

  tests.itSupportsSystemProps({
    component: Textarea,
    props: defaultProps,
    displayName: 'Textarea',
    stylesApiSelectors: [...inputStylesApiSelectors],
  })

  tests.itSupportsInputProps({
    component: Textarea,
    props: defaultProps,
    selector: 'textarea',
  })

  tests.itSupportsSharedInputDefaults({
    component: Textarea,
    props: defaultProps,
    componentName: 'Textarea',
  })

  describe('Vue-specific behavior', () => {
    function withProvider(component: any, props?: Record<string, any>, slots?: any): any {
      if (props === undefined && typeof component === 'function' && !component.name) {
        return render(() => component()).wrapper
      }
      return render(() => h(component, props ?? {}, slots)).wrapper
    }

    it('renders Textarea as a multiline input with bottom section', () => {
      const wrapper = withProvider(() =>
        h(Textarea, {
          id: 'textarea',
          label: 'Textarea label',
          resize: 'vertical',
          bottomSection: 'Bottom',
          minRows: 3,
        }),
      )

      const root = wrapper.find('.mantine-Input-wrapper')
      const textarea = wrapper.find('textarea')

      expect(root.attributes('data-multiline')).toBe('true')
      expect(root.attributes('data-with-bottom-section')).toBe('true')
      expect(textarea.exists()).toBe(true)
      expect(textarea.attributes('rows')).toBe('3')
      expect(wrapper.text()).toContain('Bottom')
    })
    it('Textarea: renders #bottomSection slot, it wins over the bottomSection prop', () => {
      const fromSlot = withProvider(
        Textarea,
        {},
        { bottomSection: () => h('span', { class: 'slot-bottom' }, '0/100') },
      )
      expect(fromSlot.find('.slot-bottom').exists()).toBe(true)

      const both = withProvider(
        Textarea,
        { bottomSection: h('span', { class: 'prop-bottom' }, '0/100') },
        { bottomSection: () => h('span', { class: 'slot-bottom' }, '0/100') },
      )
      expect(both.find('.slot-bottom').exists()).toBe(true)
      expect(both.find('.prop-bottom').exists()).toBe(false)
    })
  })
})
