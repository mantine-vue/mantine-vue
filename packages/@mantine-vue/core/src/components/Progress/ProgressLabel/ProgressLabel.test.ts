import { describe } from 'vitest'
import { createContextContainer, tests } from '@mantine-vue-tests/core'
import { ProgressRoot } from '../ProgressRoot/ProgressRoot'
import { ProgressLabel } from './ProgressLabel'

const TestContainer = createContextContainer(ProgressLabel, ProgressRoot, {})

describe('@mantine-vue/core/ProgressLabel', () => {
  tests.itSupportsSystemProps({
    component: TestContainer,
    props: {},
    children: true,
    displayName: 'ProgressLabel',
    stylesApiSelectors: ['label'],
    stylesApiName: 'Progress',
    selector: '.mantine-Progress-label',
    compound: true,
    providerStylesApi: false,
  })
})
