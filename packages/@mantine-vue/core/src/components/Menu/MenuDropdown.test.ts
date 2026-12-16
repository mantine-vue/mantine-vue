import { describe } from 'vitest'
import { createContextContainer, tests } from '@mantine-vue-tests/core'
import { Menu, MenuDropdown } from './Menu'

const TestContainer = createContextContainer(MenuDropdown, Menu, {
  opened: true,
  withinPortal: false,
})

describe('@mantine-vue/core/MenuDropdown', () => {
  tests.itSupportsSystemProps({
    component: TestContainer,
    props: {},
    children: true,
    displayName: 'MenuDropdown',
    stylesApiSelectors: ['dropdown'],
    stylesApiName: 'Menu',
    compound: true,
    providerStylesApi: false,
  })
})
