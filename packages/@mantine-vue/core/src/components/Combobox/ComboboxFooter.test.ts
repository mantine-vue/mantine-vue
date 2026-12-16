import { describe } from 'vitest'
import { createContextContainer, tests } from '@mantine-vue-tests/core'
import { Combobox, ComboboxFooter } from './Combobox'

const TestContainer = createContextContainer(ComboboxFooter, Combobox, { withinPortal: false })

const defaultProps = {}

describe('@mantine-vue/core/ComboboxFooter', () => {
  tests.itSupportsSystemProps({
    component: TestContainer,
    props: defaultProps,
    children: true,
    displayName: 'ComboboxFooter',
    stylesApiSelectors: ['footer'],
    stylesApiName: 'Combobox',
    selector: '.mantine-Combobox-footer',
    compound: true,
    providerStylesApi: false,
  })

  tests.itThrowsContextError({
    component: ComboboxFooter,
    props: defaultProps,
    error: 'Combobox component was not found in tree',
  })
})
