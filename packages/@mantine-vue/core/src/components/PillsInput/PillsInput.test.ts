import { describe, expect, it } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { inputDefaultProps, inputStylesApiSelectors, render, tests } from '@mantine-vue-tests/core'
import { Pill, PillGroup } from '../Pill'
import { PillsInput, PillsInputField } from './index'

const slots = { default: () => h(PillsInput.Field) }

/** Renders inside `MantineProvider` and returns the Vue Test Utils wrapper. */
function withProvider(component: any, _options: Record<string, any> = {}) {
  return render(() => component()).wrapper
}

describe('@mantine-vue/core/PillsInput', () => {
  tests.itSupportsSystemProps({
    component: PillsInput,
    props: inputDefaultProps,
    slots,
    children: true,
    displayName: 'PillsInput',
    stylesApiSelectors: [...inputStylesApiSelectors],
  })

  tests.itSupportsInputWrapperProps({
    component: PillsInput,
    props: inputDefaultProps,
    slots,
  })

  tests.itSupportsInputSections({
    component: PillsInput,
    props: inputDefaultProps,
    slots,
  })

  tests.itSupportsSharedInputDefaults({
    component: PillsInput,
    props: inputDefaultProps,
    slots,
    componentName: 'PillsInput',
  })

  it('focuses field when input root is clicked', async () => {
    const wrapper = withProvider(
      () =>
        h(PillsInput, { label: 'Tags' }, () =>
          h(PillGroup, null, () => [
            h(Pill, null, () => 'Vue'),
            h(PillsInputField, { placeholder: 'Add tag' }),
          ]),
        ),
      { attachTo: document.body },
    )

    await wrapper.find('[data-no-overflow="true"]').trigger('click')
    await nextTick()

    expect(document.activeElement).toBe(wrapper.find('input[placeholder="Add tag"]').element)
    wrapper.unmount()
  })

  it('PillsInput.Field receives disabled, aria and input ref from context', () => {
    const inputRef = ref<HTMLInputElement | null>(null)
    const wrapper = withProvider(() =>
      h(PillsInput, { id: 'tags', error: 'Tags error', disabled: true }, () =>
        h(PillsInputField, { inputRef, placeholder: 'Tags field' }),
      ),
    )
    const input = wrapper.find('input[placeholder="Tags field"]')

    expect(input.attributes('id')).toBe('tags')
    expect(input.attributes('disabled')).toBeDefined()
    expect(input.attributes('aria-invalid')).toBe('true')
    expect(input.attributes('aria-describedby')).toBe('tags-error')
    expect(inputRef.value).toBe(input.element)
  })

  it('exposes Mantine-like static field component', () => {
    expect(PillsInput.Field).toBe(PillsInputField)
  })
})
