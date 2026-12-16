import { describe } from 'vitest'
import { tests } from '@mantine-vue-tests/core'
import { InputError } from './InputError'

describe('@mantine-vue/core/InputError', () => {
  tests.itSupportsSystemProps({
    component: InputError,
    props: {},
    varsResolver: true,
    children: true,
    displayName: 'InputError',
    stylesApiName: 'InputWrapper',
    stylesApiSelectors: ['error'],
  })
})
