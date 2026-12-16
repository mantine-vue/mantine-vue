import { describe } from 'vitest'
import { tests } from '@mantine-vue-tests/core'
import { Mark } from './Mark'

describe('@mantine-vue/core/Mark', () => {
  tests.itSupportsSystemProps({
    component: Mark,
    props: {},
    varsResolver: true,
    children: true,
    displayName: 'Mark',
    stylesApiSelectors: ['root'],
  })
})
