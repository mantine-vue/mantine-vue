import { describe } from 'vitest'
import { tests } from '@mantine-vue-tests/core'
import { PaginationRoot } from './PaginationRoot'

describe('@mantine-vue/core/PaginationRoot', () => {
  tests.itSupportsSystemProps({
    component: PaginationRoot,
    props: { total: 10 },
    varsResolver: true,
    children: true,
    displayName: 'PaginationRoot',
    stylesApiSelectors: ['root'],
    stylesApiName: 'Pagination',
  })
})
