import { describe } from 'vitest'
import { createContextContainer, tests } from '@mantine-vue-tests/core'
import { Combobox, ComboboxSearch } from './Combobox'

const TestContainer = createContextContainer(ComboboxSearch, Combobox, { withinPortal: false })

const defaultProps = {
  leftSection: '$',
}

describe('@mantine-vue/core/ComboboxSearch', () => {
  tests.itSupportsSystemProps({
    component: TestContainer,
    props: defaultProps,
    displayName: 'ComboboxSearch',
    stylesApiSelectors: ['input', 'section', 'wrapper'],
    stylesApiName: 'Combobox',
    selector: '.mantine-Combobox-wrapper',
    compound: true,
    providerStylesApi: false,
  })

  tests.itThrowsContextError({
    component: ComboboxSearch,
    props: defaultProps,
    error: 'Combobox component was not found in tree',
  })

  tests.itSupportsFocusEvents({
    component: TestContainer,
    props: defaultProps,
    selector: '.mantine-Combobox-input',
  })
})
