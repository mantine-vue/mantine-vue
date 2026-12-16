import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { createContextContainer, getByText, render, tests } from '@mantine-vue-tests/core'
import { Tour, TourTitle } from './Tour'

const TestContainer = createContextContainer(TourTitle, Tour.Root, {
  active: true,
  stepsCount: 1,
  withinPortal: false,
})

const defaultProps = {}

describe('@mantine-vue/core/TourTitle', () => {
  tests.itSupportsSystemProps({
    component: TestContainer,
    props: defaultProps,
    children: true,
    displayName: 'TourTitle',
    stylesApiSelectors: ['title'],
    stylesApiName: 'Tour',
    compound: true,
    providerStylesApi: false,
    selector: '.mantine-Tour-title',
  })

  it('renders children', () => {
    render(() => h(TestContainer, null, () => 'Test title'))
    expect(getByText('Test title')).toBeTruthy()
  })

  it('renders as h3 element', () => {
    render(() => h(TestContainer, null, () => 'Heading'))
    expect(getByText('Heading').tagName).toBe('H3')
  })
})
