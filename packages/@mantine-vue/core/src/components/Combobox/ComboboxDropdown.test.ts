import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { createContextContainer, render, tests } from '@mantine-vue-tests/core'
import { Combobox, ComboboxDropdown } from './Combobox'

const TestContainer = createContextContainer(ComboboxDropdown, Combobox, {
  withinPortal: false,
  keepMounted: true,
})

const defaultProps = {}

describe('@mantine-vue/core/ComboboxDropdown', () => {
  tests.itSupportsSystemProps({
    component: TestContainer,
    props: defaultProps,
    children: true,
    displayName: 'ComboboxDropdown',
    stylesApiSelectors: ['dropdown'],
    stylesApiName: 'Combobox',
    selector: '.mantine-Combobox-dropdown',
    compound: true,
    providerStylesApi: false,
  })

  tests.itThrowsContextError({
    component: ComboboxDropdown,
    props: defaultProps,
    error: 'Combobox component was not found in tree',
  })

  it('sets data-hidden attribute based on hidden prop', async () => {
    const { container, rerender } = render(() => h(TestContainer, { hidden: true }, () => 'test'))
    expect(container.querySelector('.mantine-Combobox-dropdown')!.hasAttribute('data-hidden')).toBe(
      true,
    )

    await rerender(() => h(TestContainer, { hidden: false }, () => 'test'))
    expect(container.querySelector('.mantine-Combobox-dropdown')!.hasAttribute('data-hidden')).toBe(
      false,
    )
  })
})
