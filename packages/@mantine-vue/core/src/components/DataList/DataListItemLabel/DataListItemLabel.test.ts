import { describe } from 'vitest'
import { createContextContainer, tests } from '@mantine-vue-tests/core'
import { DataList } from '../DataList'
import { DataListItemLabel } from './DataListItemLabel'

const TestContainer = createContextContainer(DataListItemLabel, DataList, {})

describe('@mantine-vue/core/DataListItemLabel', () => {
  tests.itSupportsSystemProps({
    component: TestContainer,
    props: {},
    children: true,
    displayName: 'DataListItemLabel',
    stylesApiSelectors: ['itemLabel'],
    selector: 'dt',
    providerStylesApi: false,
    compound: true,
    stylesApiName: 'DataList',
  })
})
