import { describe } from 'vitest'
import { tests } from '@mantine-vue-tests/core'
import { AvatarGroup } from './AvatarGroup'

const defaultProps = {}

describe('@mantine-vue/core/AvatarGroup', () => {
  tests.itSupportsSystemProps({
    component: AvatarGroup,
    props: defaultProps,
    varsResolver: true,
    children: true,
    displayName: 'AvatarGroup',
    stylesApiSelectors: ['group'],
  })
})
