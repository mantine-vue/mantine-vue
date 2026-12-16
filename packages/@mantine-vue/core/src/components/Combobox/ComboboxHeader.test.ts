import { describe } from 'vitest'
import { createContextContainer, tests } from '@mantine-vue-tests/core'
import { Combobox, ComboboxHeader } from './Combobox'

const TestContainer = createContextContainer(ComboboxHeader, Combobox, { withinPortal: false })

const defaultProps = {}

describe('@mantine-vue/core/ComboboxHeader', () => {
  tests.itSupportsSystemProps({
    component: TestContainer,
    props: defaultProps,
    children: true,
    displayName: 'ComboboxHeader',
    stylesApiSelectors: ['header'],
    stylesApiName: 'Combobox',
    selector: '.mantine-Combobox-header',
    compound: true,
    providerStylesApi: false,
  })

  tests.itThrowsContextError({
    component: ComboboxHeader,
    props: defaultProps,
    error: 'Combobox component was not found in tree',
  })
})
