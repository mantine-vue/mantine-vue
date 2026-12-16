import { describe } from 'vitest'
import { createContextContainer, tests } from '@mantine-vue-tests/core'
import { DataList } from '../DataList'
import { DataListItemValue } from './DataListItemValue'

const TestContainer = createContextContainer(DataListItemValue, DataList, {})

describe('@mantine-vue/core/DataListItemValue', () => {
  tests.itSupportsSystemProps({
    component: TestContainer,
    props: {},
    children: true,
    displayName: 'DataListItemValue',
    stylesApiSelectors: ['itemValue'],
    selector: 'dd',
    providerStylesApi: false,
    compound: true,
    stylesApiName: 'DataList',
  })
})
