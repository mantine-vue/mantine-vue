import { describe } from 'vitest'
import { createContextContainer, tests } from '@mantine-vue-tests/core'
import { Grid } from '../Grid'
import { GridCol } from './GridCol'

const TestContainer = createContextContainer(GridCol, Grid, {})

describe('@mantine-vue/core/GridCol', () => {
  tests.itSupportsSystemProps({
    component: TestContainer,
    props: {},
    children: true,
    displayName: 'GridCol',
    stylesApiSelectors: ['col'],
    stylesApiName: 'Grid',
    selector: '.mantine-Grid-col',
    compound: true,
    providerStylesApi: false,
  })
})
