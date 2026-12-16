import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { createContextContainer, getByRole, render, tests } from '@mantine-vue-tests/core'
import { ProgressRoot } from '../ProgressRoot/ProgressRoot'
import { ProgressSection } from './ProgressSection'

const TestContainer = createContextContainer(ProgressSection, ProgressRoot, {})

describe('@mantine-vue/core/ProgressSection', () => {
  tests.itSupportsSystemProps({
    component: TestContainer,
    props: { value: 20 },
    children: true,
    displayName: 'ProgressSection',
    stylesApiSelectors: ['section'],
    stylesApiName: 'Progress',
    selector: '[role="progressbar"]',
    compound: true,
    providerStylesApi: false,
  })

  it('sets aria attributes based on props', () => {
    render(() => h(TestContainer, { value: 20 }))
    const element = getByRole('progressbar')
    expect(element.getAttribute('aria-valuemax')).toBe('100')
    expect(element.getAttribute('aria-valuemin')).toBe('0')
    expect(element.getAttribute('aria-valuenow')).toBe('20')
    expect(element.getAttribute('aria-valuetext')).toBe('20%')
  })

  it('sets data-striped attribute based on striped prop', async () => {
    const { rerender } = render(() => h(TestContainer, { value: 20, striped: true }))
    expect(getByRole('progressbar').hasAttribute('data-striped')).toBe(true)

    await rerender(() => h(TestContainer, { value: 20, striped: false }))
    expect(getByRole('progressbar').hasAttribute('data-striped')).toBe(false)
  })

  it('sets data-animated attribute based on animated prop', async () => {
    const { rerender } = render(() => h(TestContainer, { value: 20, animated: true }))
    expect(getByRole('progressbar').hasAttribute('data-animated')).toBe(true)
    expect(getByRole('progressbar').hasAttribute('data-striped')).toBe(true)

    await rerender(() => h(TestContainer, { value: 20, animated: false }))
    expect(getByRole('progressbar').hasAttribute('data-animated')).toBe(false)
  })
})
