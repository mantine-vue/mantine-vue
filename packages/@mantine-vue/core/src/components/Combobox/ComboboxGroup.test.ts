import { describe } from 'vitest'
import { createContextContainer, tests } from '@mantine-vue-tests/core'
import { Combobox, ComboboxGroup } from './Combobox'

const TestContainer = createContextContainer(ComboboxGroup, Combobox, { withinPortal: false })

const defaultProps = {
  label: 'test-label',
}

describe('@mantine-vue/core/ComboboxGroup', () => {
  tests.itSupportsSystemProps({
    component: TestContainer,
    props: defaultProps,
    children: true,
    displayName: 'ComboboxGroup',
    stylesApiSelectors: ['group', 'groupLabel'],
    stylesApiName: 'Combobox',
    selector: '.mantine-Combobox-group',
    compound: true,
    providerStylesApi: false,
  })

  tests.itThrowsContextError({
    component: ComboboxGroup,
    props: defaultProps,
    error: 'Combobox component was not found in tree',
  })
})
