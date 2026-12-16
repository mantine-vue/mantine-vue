import { describe, expect, it } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { createContextContainer, getByRole, render, tests } from '@mantine-vue-tests/core'
import { providePillsInputContext } from '../PillsInput.context'
import { PillsInputField } from './PillsInputField'

const PillsInputProvider = defineComponent({
  setup(_, { slots }) {
    providePillsInputContext({ size: 'sm', fieldRef: ref(null) })
    return () => slots.default?.()
  },
})

const TestContainer = createContextContainer(PillsInputField, PillsInputProvider)

describe('@mantine-vue/core/PillsInputField', () => {
  tests.itSupportsVModel({ component: PillsInputField, selector: 'input', kind: 'text' })

  tests.itSupportsSystemProps({
    component: TestContainer,
    props: {},
    displayName: 'PillsInputField',
    stylesApiSelectors: ['field'],
  })

  it('sets data-type attribute based on type prop', () => {
    render(() => h(TestContainer, { type: 'auto' }))
    expect(getByRole('textbox').getAttribute('data-type')).toBe('auto')
  })

  it('sets data-disabled attribute based on disabled prop', async () => {
    const { rerender } = render(() => h(TestContainer, { disabled: true }))
    expect(getByRole('textbox').hasAttribute('data-disabled')).toBe(true)

    await rerender(() => h(TestContainer, { disabled: false }))
    expect(getByRole('textbox').hasAttribute('data-disabled')).toBe(false)
  })
})
