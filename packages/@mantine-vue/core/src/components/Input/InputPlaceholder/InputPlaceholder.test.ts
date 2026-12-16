import { describe } from 'vitest'
import { tests } from '@mantine-vue-tests/core'
import { InputPlaceholder } from './InputPlaceholder'

describe('@mantine-vue/core/InputPlaceholder', () => {
  tests.itSupportsSystemProps({
    component: InputPlaceholder,
    props: {},
    children: true,
    displayName: 'InputPlaceholder',
    stylesApiSelectors: ['placeholder'],
  })
})
