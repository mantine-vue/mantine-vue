import { describe } from 'vitest'
import { tests } from '@mantine-vue-tests/core'
import { ButtonGroupSection } from './ButtonGroupSection'

const defaultProps = {}

describe('@mantine-vue/core/ButtonGroupSection', () => {
  tests.itSupportsSystemProps({
    component: ButtonGroupSection,
    props: defaultProps,
    varsResolver: true,
    children: true,
    displayName: 'ButtonGroupSection',
    stylesApiSelectors: ['groupSection'],
  })
})
