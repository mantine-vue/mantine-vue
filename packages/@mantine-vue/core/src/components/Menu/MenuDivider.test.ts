import { describe } from 'vitest'
import { createContextContainer, tests } from '@mantine-vue-tests/core'
import { Menu, MenuDivider } from './Menu'

const TestContainer = createContextContainer(MenuDivider, Menu, { opened: true })

describe('@mantine-vue/core/MenuDivider', () => {
  tests.itSupportsSystemProps({
    component: TestContainer,
    props: {},
    children: true,
    displayName: 'MenuDivider',
    stylesApiSelectors: ['divider'],
    stylesApiName: 'Menu',
    compound: true,
    providerStylesApi: false,
  })
})
