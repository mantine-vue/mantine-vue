import { describe } from 'vitest'
import { createContextContainer, tests } from '@mantine-vue-tests/core'
import { PaginationRoot } from '../PaginationRoot/PaginationRoot'
import { PaginationDots } from './PaginationDots'

const TestContainer = createContextContainer(PaginationDots, PaginationRoot, { total: 10 })

describe('@mantine-vue/core/PaginationDots', () => {
  tests.itSupportsSystemProps({
    component: TestContainer,
    props: {},
    displayName: 'PaginationDots',
    stylesApiSelectors: ['dots'],
    stylesApiName: 'Pagination',
    compound: true,
    providerStylesApi: false,
    selector: '.mantine-Pagination-dots',
  })

  tests.itThrowsContextError({
    component: PaginationDots,
    props: {},
    error: 'Pagination.Root component was not found in tree',
  })
})
