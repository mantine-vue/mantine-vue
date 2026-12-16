import { describe } from 'vitest'
import { createContextContainer, tests } from '@mantine-vue-tests/core'
import { DataList } from '../DataList'
import { DataListItem } from './DataListItem'

const TestContainer = createContextContainer(DataListItem, DataList, {})

describe('@mantine-vue/core/DataListItem', () => {
  tests.itSupportsSystemProps({
    component: TestContainer,
    props: {},
    children: true,
    displayName: 'DataListItem',
    stylesApiSelectors: ['item'],
    selector: '.mantine-DataList-item',
    providerStylesApi: false,
    compound: true,
    stylesApiName: 'DataList',
  })
})
