import { describe } from 'vitest'
import { tests } from '@mantine-vue-tests/core'
import { Typography } from './Typography'

describe('@mantine-vue/core/Typography', () => {
  tests.itSupportsSystemProps({
    component: Typography,
    props: {},
    children: true,
    displayName: 'Typography',
    stylesApiSelectors: ['root'],
  })
})
