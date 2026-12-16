import { describe } from 'vitest'
import { tests } from '@mantine-vue-tests/core'
import { PillGroup } from './PillGroup'

describe('@mantine-vue/core/PillGroup', () => {
  tests.itSupportsSystemProps({
    component: PillGroup,
    props: {},
    varsResolver: true,
    children: true,
    displayName: 'PillGroup',
    stylesApiSelectors: ['group'],
  })
})
