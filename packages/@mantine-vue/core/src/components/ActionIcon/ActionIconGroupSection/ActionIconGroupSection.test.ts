import { describe } from 'vitest'
import { tests } from '@mantine-vue-tests/core'
import { ActionIconGroupSection } from './ActionIconGroupSection'

const defaultProps = {}

describe('@mantine-vue/core/ActionIconGroupSection', () => {
  tests.itSupportsSystemProps({
    component: ActionIconGroupSection,
    props: defaultProps,
    varsResolver: true,
    children: true,
    displayName: 'ActionIconGroupSection',
    stylesApiSelectors: ['groupSection'],
  })
})
