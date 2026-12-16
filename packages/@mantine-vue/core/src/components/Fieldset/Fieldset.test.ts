import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { getByText, render, tests } from '@mantine-vue-tests/core'
import { Fieldset } from './index'

const defaultProps = {
  legend: 'test-legend',
}

describe('@mantine-vue/core/Fieldset', () => {
  tests.itSupportsSystemProps({
    component: Fieldset,
    props: defaultProps,
    varsResolver: true,
    children: true,
    displayName: 'Fieldset',
    stylesApiSelectors: ['root', 'legend'],
  })

  it('renders given label', () => {
    render(() => h(Fieldset, { ...defaultProps, legend: 'test-legend' }))
    expect(getByText('test-legend')).toBeTruthy()
  })

  it('renders legend slot and children', () => {
    const { container } = render(() =>
      h(Fieldset, null, { legend: () => 'Slot legend', default: () => 'Field content' }),
    )
    expect(container.querySelector('legend')!.textContent).toBe('Slot legend')
    expect(container.textContent).toContain('Field content')
  })

  it('supports radius variable', () => {
    const { container } = render(() => h(Fieldset, { ...defaultProps, radius: 'sm' }))
    expect(container.querySelector('fieldset')!.getAttribute('style')).toContain(
      '--fieldset-radius: var(--mantine-radius-sm)',
    )
  })
})
