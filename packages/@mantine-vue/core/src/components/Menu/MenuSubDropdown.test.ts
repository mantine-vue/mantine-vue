import { describe } from 'vitest'
import { createContextContainer, tests } from '@mantine-vue-tests/core'
import { Menu, MenuSubDropdown } from './Menu'

const TestContainer = createContextContainer(MenuSubDropdown, Menu, {
  opened: true,
  withinPortal: false,
})

describe('@mantine-vue/core/MenuSubDropdown', () => {
  tests.itSupportsSystemProps({
    component: TestContainer,
    props: {},
    children: true,
    displayName: 'MenuSubDropdown',
    stylesApiSelectors: ['dropdown'],
    stylesApiName: 'Menu',
    compound: true,
    providerStylesApi: false,
  })
})
