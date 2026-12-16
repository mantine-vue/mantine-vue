import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { createContextContainer, getByRole, render, tests } from '@mantine-vue-tests/core'
import { PaginationRoot } from '../PaginationRoot/PaginationRoot'
import { PaginationControl } from './PaginationControl'

const TestContainer = createContextContainer(PaginationControl, PaginationRoot, { total: 10 })

describe('@mantine-vue/core/PaginationControl', () => {
  tests.itSupportsSystemProps({
    component: TestContainer,
    props: {},
    displayName: 'PaginationControl',
    stylesApiSelectors: ['control'],
    stylesApiName: 'Pagination',
    compound: true,
    providerStylesApi: false,
    selector: '.mantine-Pagination-control',
  })

  tests.itThrowsContextError({
    component: PaginationControl,
    props: {},
    error: 'Pagination.Root component was not found in tree',
  })

  it('has data-active attribute when active prop is set', async () => {
    const { rerender } = render(() => h(TestContainer, { active: false }))
    expect(getByRole('button').hasAttribute('data-active')).toBe(false)

    await rerender(() => h(TestContainer, { active: true }))
    expect(getByRole('button').hasAttribute('data-active')).toBe(true)
  })

  it('has data-disabled attribute when disabled prop is set', async () => {
    const { rerender } = render(() => h(TestContainer, { disabled: false }))
    expect(getByRole('button').hasAttribute('data-disabled')).toBe(false)

    await rerender(() => h(TestContainer, { disabled: true }))
    expect(getByRole('button').hasAttribute('data-disabled')).toBe(true)
  })
})
