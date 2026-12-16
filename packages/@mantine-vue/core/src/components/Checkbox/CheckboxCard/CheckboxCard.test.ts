import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { getByRole, render, tests } from '@mantine-vue-tests/core'
import { CheckboxIndicator } from '../CheckboxIndicator/CheckboxIndicator'
import { CheckboxCard } from './CheckboxCard'

const defaultProps = {}

function withProvider(component: any) {
  return render(() => component()).wrapper
}

describe('@mantine-vue/core/CheckboxCard', () => {
  tests.itSupportsSystemProps({
    component: CheckboxCard,
    props: defaultProps,
    varsResolver: true,
    children: true,
    displayName: 'CheckboxCard',
    stylesApiSelectors: ['card'],
  })

  it('sets aria-checked attribute based on checked prop', async () => {
    const { rerender } = render(() => h(CheckboxCard, { checked: true }))
    expect(getByRole('checkbox').getAttribute('aria-checked')).toBe('true')

    await rerender(() => h(CheckboxCard, { checked: false }))
    expect(getByRole('checkbox').getAttribute('aria-checked')).toBe('false')
  })

  it('sets aria-checked to mixed when indeterminate prop is set', async () => {
    const { rerender } = render(() => h(CheckboxCard, { indeterminate: true }))
    expect(getByRole('checkbox').getAttribute('aria-checked')).toBe('mixed')

    await rerender(() => h(CheckboxCard, { indeterminate: true, checked: true }))
    expect(getByRole('checkbox').getAttribute('aria-checked')).toBe('mixed')

    await rerender(() => h(CheckboxCard, { indeterminate: false, checked: true }))
    expect(getByRole('checkbox').getAttribute('aria-checked')).toBe('true')
  })

  it('sets data-indeterminate attribute based on indeterminate prop', async () => {
    const { rerender } = render(() => h(CheckboxCard, { indeterminate: true }))
    expect(getByRole('checkbox').getAttribute('data-indeterminate')).toBe('true')

    await rerender(() => h(CheckboxCard, { indeterminate: false }))
    expect(getByRole('checkbox').hasAttribute('data-indeterminate')).toBe(false)
  })

  it('propagates indeterminate state to CheckboxIndicator via context', () => {
    const { container } = render(() =>
      h(CheckboxCard, { indeterminate: true }, () =>
        h(CheckboxIndicator, { 'data-testid': 'indicator' }),
      ),
    )
    expect(container.querySelector('[data-testid="indicator"]')!.getAttribute('data-checked')).toBe(
      'true',
    )
  })

  it('keeps CheckboxIndicator checked when card indeterminate is explicitly false', () => {
    const { container } = render(() =>
      h(CheckboxCard, { checked: true, indeterminate: false }, () =>
        h(CheckboxIndicator, { 'data-testid': 'indicator' }),
      ),
    )
    expect(container.querySelector('[data-testid="indicator"]')!.getAttribute('data-checked')).toBe(
      'true',
    )
  })

  it('sets data-checked attribute based on checked prop', async () => {
    const { rerender } = render(() => h(CheckboxCard, { checked: true }))
    expect(getByRole('checkbox').getAttribute('data-checked')).toBe('true')

    await rerender(() => h(CheckboxCard, { checked: false }))
    expect(getByRole('checkbox').hasAttribute('data-checked')).toBe(false)
  })

  it('sets data-with-border attribute based on withBorder prop', async () => {
    const { rerender } = render(() => h(CheckboxCard, { withBorder: true }))
    expect(getByRole('checkbox').getAttribute('data-with-border')).toBe('true')

    await rerender(() => h(CheckboxCard, { withBorder: false }))
    expect(getByRole('checkbox').hasAttribute('data-with-border')).toBe(false)
  })

  it('Checkbox.Card provides checked state to Checkbox.Indicator', async () => {
    const wrapper = withProvider(() =>
      h(CheckboxCard, { value: 'card' }, () => [
        h(CheckboxIndicator, { 'data-testid': 'indicator' }),
        h('span', 'Checkbox card'),
      ]),
    )

    expect(wrapper.find('[data-testid="indicator"]').attributes('data-checked')).toBeUndefined()

    await wrapper.find('[role="checkbox"]').trigger('click')

    expect(wrapper.find('[data-testid="indicator"]').attributes('data-checked')).toBe('true')
  })
})
