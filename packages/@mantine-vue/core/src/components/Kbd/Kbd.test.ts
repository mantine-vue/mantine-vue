import { describe } from 'vitest'
import { tests } from '@mantine-vue-tests/core'
import { Kbd } from './index'

describe('@mantine-vue/core/Kbd', () => {
  tests.itSupportsSystemProps({
    component: Kbd,
    props: {},
    varsResolver: true,
    children: true,
    displayName: 'Kbd',
    stylesApiSelectors: ['root'],
  })
})
