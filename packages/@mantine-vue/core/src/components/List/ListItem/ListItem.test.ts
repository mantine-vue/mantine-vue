import { describe } from 'vitest'
import { createContextContainer, tests } from '@mantine-vue-tests/core'
import { List } from '../List'
import { ListItem } from './ListItem'

const TestContainer = createContextContainer(ListItem, List, {})

describe('@mantine-vue/core/ListItem', () => {
  tests.itSupportsSystemProps({
    component: TestContainer,
    props: { icon: '$' },
    children: true,
    displayName: 'ListItem',
    stylesApiSelectors: ['item', 'itemIcon', 'itemLabel', 'itemWrapper'],
    selector: 'li',
    providerStylesApi: false,
    compound: true,
    stylesApiName: 'List',
  })
})
