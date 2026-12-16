import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { getByText, render, tests, userEvent } from '@mantine-vue-tests/core'
import { InputLabel } from './InputLabel'

describe('@mantine-vue/core/InputLabel', () => {
  tests.itSupportsSystemProps({
    component: InputLabel,
    props: { required: true },
    varsResolver: true,
    children: true,
    stylesApiName: 'InputWrapper',
    displayName: 'InputLabel',
    stylesApiSelectors: ['label', 'required'],
  })

  it('renders required asterisk if required prop is set', async () => {
    const { container, rerender } = render(() => h(InputLabel, { required: true }, () => 'Label'))
    expect(container.querySelector('.mantine-InputWrapper-required')!.textContent).toContain('*')

    await rerender(() => h(InputLabel, { required: false }, () => 'Label'))
    expect(container.querySelector('.mantine-InputWrapper-required')).toBe(null)
  })

  it('changes root element based on labelElement prop', async () => {
    const { rerender } = render(() => h(InputLabel, { labelElement: 'label' }, () => 'Label'))
    expect(getByText('Label').tagName).toBe('LABEL')

    await rerender(() => h(InputLabel, { labelElement: 'div' }, () => 'Label'))
    expect(getByText('Label').tagName).toBe('DIV')
  })

  it('sets data-required attribute if required prop is set', async () => {
    const { container, rerender } = render(() => h(InputLabel, { required: true }, () => 'Label'))
    expect(container.querySelector('[data-required]')).not.toBe(null)

    await rerender(() => h(InputLabel, { required: false }, () => 'Label'))
    expect(container.querySelector('[data-required]')).toBe(null)
  })

  it('sets htmlFor attribute if labelElement is label', async () => {
    const { container, rerender } = render(() =>
      h(InputLabel, { labelElement: 'label', htmlFor: 'test' }),
    )
    expect(container.querySelector('[for="test"]')).not.toBe(null)

    await rerender(() => h(InputLabel, { labelElement: 'div', htmlFor: 'test' }))
    expect(container.querySelector('[for="test"]')).toBe(null)
  })

  it('passes onMousedown event to root element', async () => {
    const onMousedown = vi.fn()
    render(() => h(InputLabel, { onMousedown }, () => 'Label'))
    await userEvent.click(getByText('Label'))
    expect(onMousedown).toHaveBeenCalled()
  })
})
