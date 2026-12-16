import { describe } from 'vitest'
import { tests } from '@mantine-vue-tests/core'
import { InputDescription } from './InputDescription'

describe('@mantine-vue/core/InputDescription', () => {
  tests.itSupportsSystemProps({
    component: InputDescription,
    props: {},
    varsResolver: true,
    children: true,
    displayName: 'InputDescription',
    stylesApiName: 'InputWrapper',
    stylesApiSelectors: ['description'],
  })
})
