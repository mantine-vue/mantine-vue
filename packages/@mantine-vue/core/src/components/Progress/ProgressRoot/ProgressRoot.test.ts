import { describe } from 'vitest'
import { tests } from '@mantine-vue-tests/core'
import { ProgressRoot } from './ProgressRoot'

describe('@mantine-vue/core/ProgressRoot', () => {
  tests.itSupportsSystemProps({
    component: ProgressRoot,
    props: {},
    varsResolver: true,
    children: true,
    displayName: 'ProgressRoot',
    stylesApiSelectors: ['root'],
    stylesApiName: 'Progress',
  })
})
