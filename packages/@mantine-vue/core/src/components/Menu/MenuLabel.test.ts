import { describe } from 'vitest'
import { createContextContainer, tests } from '@mantine-vue-tests/core'
import { Menu, MenuLabel } from './Menu'

const TestContainer = createContextContainer(MenuLabel, Menu, { opened: true })

describe('@mantine-vue/core/MenuLabel', () => {
  tests.itSupportsSystemProps({
    component: TestContainer,
    props: {},
    children: true,
    displayName: 'MenuLabel',
    stylesApiSelectors: ['label'],
    stylesApiName: 'Menu',
    compound: true,
    providerStylesApi: false,
  })
})
