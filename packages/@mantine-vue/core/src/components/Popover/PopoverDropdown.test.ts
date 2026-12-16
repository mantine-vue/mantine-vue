import { describe } from 'vitest'
import { createContextContainer, tests } from '@mantine-vue-tests/core'
import { Popover, PopoverDropdown } from './index'

const TestContainer = createContextContainer(PopoverDropdown, Popover, {
  opened: true,
  withArrow: true,
  withinPortal: false,
})

describe('@mantine-vue/core/PopoverDropdown', () => {
  tests.itSupportsSystemProps({
    component: TestContainer,
    props: {},
    children: true,
    displayName: 'PopoverDropdown',
    stylesApiName: 'Popover',
    stylesApiSelectors: ['dropdown', 'arrow'],
    providerStylesApi: false,
    compound: true,
  })

  tests.itThrowsContextError({
    component: PopoverDropdown,
    props: {},
    error: 'Popover component was not found in the tree',
  })
})
