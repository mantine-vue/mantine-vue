import { describe } from 'vitest'
import { tests } from '@mantine-vue-tests/core'
import { ComboboxChevron } from './Combobox'

const defaultProps = {}

describe('@mantine-vue/core/ComboboxChevron', () => {
  tests.itSupportsSystemProps({
    component: ComboboxChevron,
    props: defaultProps,
    varsResolver: true,
    refType: SVGSVGElement,
    displayName: 'ComboboxChevron',
    stylesApiSelectors: ['chevron'],
  })
})
