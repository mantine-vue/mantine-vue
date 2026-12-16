import { describe } from 'vitest'
import { createContextContainer, tests } from '@mantine-vue-tests/core'
import { Combobox, ComboboxOptions } from './Combobox'

const TestContainer = createContextContainer(ComboboxOptions, Combobox, { withinPortal: false })

const defaultProps = {}

describe('@mantine-vue/core/ComboboxOptions', () => {
  tests.itSupportsSystemProps({
    component: TestContainer,
    props: defaultProps,
    children: true,
    displayName: 'ComboboxOptions',
    stylesApiSelectors: ['options'],
    stylesApiName: 'Combobox',
    selector: '.mantine-Combobox-options',
    compound: true,
    providerStylesApi: false,
  })

  tests.itThrowsContextError({
    component: ComboboxOptions,
    props: defaultProps,
    error: 'Combobox component was not found in tree',
  })
})
