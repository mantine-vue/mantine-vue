import { describe } from 'vitest'
import { createContextContainer, tests } from '@mantine-vue-tests/core'
import { Combobox, ComboboxEmpty } from './Combobox'

const TestContainer = createContextContainer(ComboboxEmpty, Combobox, { withinPortal: false })

const defaultProps = {}

describe('@mantine-vue/core/ComboboxEmpty', () => {
  tests.itSupportsSystemProps({
    component: TestContainer,
    props: defaultProps,
    children: true,
    displayName: 'ComboboxEmpty',
    stylesApiSelectors: ['empty'],
    stylesApiName: 'Combobox',
    selector: '.mantine-Combobox-empty',
    compound: true,
    providerStylesApi: false,
  })

  tests.itThrowsContextError({
    component: ComboboxEmpty,
    props: defaultProps,
    error: 'Combobox component was not found in tree',
  })
})
