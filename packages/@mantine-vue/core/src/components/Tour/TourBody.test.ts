import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { createContextContainer, getByText, render, tests } from '@mantine-vue-tests/core'
import { Tour, TourBody } from './Tour'

const TestContainer = createContextContainer(TourBody, Tour.Root, {
  active: true,
  stepsCount: 1,
  withinPortal: false,
})

const defaultProps = {}

describe('@mantine-vue/core/TourBody', () => {
  tests.itSupportsSystemProps({
    component: TestContainer,
    props: defaultProps,
    children: true,
    displayName: 'TourBody',
    stylesApiSelectors: ['body'],
    stylesApiName: 'Tour',
    compound: true,
    providerStylesApi: false,
    selector: '.mantine-Tour-body',
  })

  it('renders children', () => {
    render(() => h(TestContainer, null, () => 'Test body content'))
    expect(getByText('Test body content')).toBeTruthy()
  })
})
