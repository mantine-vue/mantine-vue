import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { inputWrapperQueries, render, tests } from '@mantine-vue-tests/core'
import { Input } from '../Input'
import { InputWrapper } from './InputWrapper'

const defaultProps = {
  id: 'test-id',
  label: 'test-label',
  error: 'test-error',
  description: 'test-description',
  required: true,
}

function withProvider(component: any) {
  return render(() => component()).wrapper
}

const renderWrapper = (props: Record<string, any> = {}, withInput = false) =>
  render(() =>
    h(InputWrapper, { ...defaultProps, ...props }, () => (withInput ? h(Input) : 'test')),
  )

const describedBy = (container: HTMLElement) =>
  container.querySelector('input')!.getAttribute('aria-describedby') || ''

describe('@mantine-vue/core/InputWrapper', () => {
  tests.itSupportsSystemProps({
    component: InputWrapper,
    props: defaultProps,
    slots: { default: () => 'test' },
    varsResolver: true,
    children: true,
    id: false,
    displayName: 'InputWrapper',
    stylesApiSelectors: ['root', 'description', 'error', 'label', 'required'],
  })

  tests.itSupportsInputWrapperProps({
    component: InputWrapper,
    props: defaultProps,
    slots: { default: () => h(Input) },
  })

  it('does not render error if error prop is boolean', () => {
    const { container } = renderWrapper({ error: true })
    expect(inputWrapperQueries.getError(container)).toBe(null)
  })

  it('generates correct ids for description and error', () => {
    const { container } = renderWrapper({ id: 'test45' })
    expect(inputWrapperQueries.getDescription(container)!.getAttribute('id')).toBe(
      'test45-description',
    )
    expect(inputWrapperQueries.getError(container)!.getAttribute('id')).toBe('test45-error')
  })

  it('sets data-variant attribute based on variant prop', () => {
    const { container } = renderWrapper({ variant: 'filled' })
    expect(
      container.querySelector('.mantine-InputWrapper-root')!.getAttribute('data-variant'),
    ).toBe('filled')
    expect(inputWrapperQueries.getDescription(container)!.getAttribute('data-variant')).toBe(
      'filled',
    )
    expect(inputWrapperQueries.getError(container)!.getAttribute('data-variant')).toBe('filled')
    expect(inputWrapperQueries.getLabel(container)!.getAttribute('data-variant')).toBe('filled')
  })

  it('changes label root element with labelElement prop', () => {
    const { container } = renderWrapper({ labelElement: 'div' })
    expect(inputWrapperQueries.getLabel(container)!.tagName).toBe('DIV')
  })

  it('supports changing root element of label, description and error with component prop', () => {
    const { container } = renderWrapper({
      labelProps: { component: 'span' },
      descriptionProps: { component: 'div' },
      errorProps: { component: 'div' },
    })

    expect(inputWrapperQueries.getLabel(container)!.tagName).toBe('SPAN')
    expect(inputWrapperQueries.getLabel(container)!.hasAttribute('for')).toBe(false)
    expect(inputWrapperQueries.getDescription(container)!.tagName).toBe('DIV')
    expect(inputWrapperQueries.getError(container)!.tagName).toBe('DIV')
  })

  it('does not reference the error id in aria-describedby when the "error" slot is omitted from inputWrapperOrder', () => {
    const { container } = renderWrapper(
      { inputWrapperOrder: ['label', 'description', 'input'] },
      true,
    )
    expect(inputWrapperQueries.getError(container)).toBe(null)
    expect(describedBy(container)).not.toContain('test-id-error')
  })

  it('does not reference the description id in aria-describedby when the "description" slot is omitted from inputWrapperOrder', () => {
    const { container } = renderWrapper({ inputWrapperOrder: ['label', 'input', 'error'] }, true)
    expect(inputWrapperQueries.getDescription(container)).toBe(null)
    expect(describedBy(container)).not.toContain('test-id-description')
  })

  it('references rendered element ids in aria-describedby with the default order', () => {
    const { container } = renderWrapper({}, true)
    expect(describedBy(container)).toContain('test-id-error')
    expect(describedBy(container)).toContain('test-id-description')
  })

  it('connects wrapper label, description, error and input aria attributes', () => {
    const wrapper = withProvider(() =>
      h(
        InputWrapper,
        {
          id: 'test-id',
          label: 'Label',
          description: 'Description',
          error: 'Error',
          required: true,
        },
        () => h(Input),
      ),
    )

    const input = wrapper.find('input')
    const label = wrapper.find('.mantine-InputWrapper-label')
    const description = wrapper.find('#test-id-description')
    const error = wrapper.find('#test-id-error')

    expect(label.text()).toContain('Label *')
    expect(description.text()).toBe('Description')
    expect(error.text()).toBe('Error')
    expect(input.attributes('id')).toBe('test-id')
    expect(input.attributes('aria-describedby')).toBe('test-id-error test-id-description')
  })
})
