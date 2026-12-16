import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { inputDefaultProps, inputStylesApiSelectors, render, tests } from '@mantine-vue-tests/core'
import { InputBase } from './index'

function withProvider(component: any) {
  return render(() => component()).wrapper
}

describe('@mantine-vue/core/InputBase', () => {
  tests.itSupportsVModel({ component: InputBase, selector: 'input', kind: 'text' })

  tests.itSupportsSystemProps({
    component: InputBase,
    props: inputDefaultProps,
    polymorphic: true,
    displayName: 'InputBase',
    stylesApiSelectors: [...inputStylesApiSelectors],
    polymorphicSelector: '.mantine-InputBase-input',
  })

  tests.itSupportsInputProps({
    component: InputBase,
    props: inputDefaultProps,
    selector: 'input',
  })

  tests.itSupportsSharedInputDefaults({
    component: InputBase,
    props: inputDefaultProps,
    componentName: 'InputBase',
  })

  it('renders InputBase directly', () => {
    const wrapper = withProvider(() => h(InputBase, { id: 'base', label: 'Base label' }))

    expect(wrapper.find('.mantine-InputWrapper-label').text()).toBe('Base label')
    expect(wrapper.find('input').attributes('id')).toBe('base')
  })
})
