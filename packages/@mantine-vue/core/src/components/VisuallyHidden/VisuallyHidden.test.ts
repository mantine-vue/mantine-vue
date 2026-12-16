import { describe } from 'vitest'
import { tests } from '@mantine-vue-tests/core'
import { VisuallyHidden } from './VisuallyHidden'

describe('@mantine-vue/core/VisuallyHidden', () => {
  tests.itSupportsSystemProps({
    component: VisuallyHidden,
    props: {},
    children: true,
    displayName: 'VisuallyHidden',
    stylesApiSelectors: ['root'],
  })
})
