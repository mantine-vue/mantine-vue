import { describe } from 'vitest'
import { tests } from '@mantine-vue-tests/core'
import { InputClearButton } from './InputClearButton'

describe('@mantine-vue/core/InputClearButton', () => {
  tests.itSupportsSystemProps({
    component: InputClearButton,
    props: {},
    polymorphic: true,
    classes: false,
    displayName: 'InputClearButton',
    stylesApiSelectors: ['root'],
  })
})
