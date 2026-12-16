import { describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import { getByText, render, tests } from '@mantine-vue-tests/core'
import { Pagination, PaginationControl, PaginationRoot } from './index'

const defaultProps = {
  total: 10,
  getControlProps: () => ({ 'aria-label': 'test-label' }),
}

/** Renders inside `MantineProvider` and returns the Vue Test Utils wrapper. */
function withProvider(component: any) {
  return render(() => component()).wrapper
}

const elementCount = (container: Element) => container.querySelectorAll('*:not(style)').length

describe('@mantine-vue/core/Pagination', () => {
  tests.itSupportsSystemProps({
    component: Pagination,
    props: defaultProps,
    displayName: 'Pagination',
    stylesApiSelectors: ['root', 'control', 'dots'],
  })

  it('renders nothing if total value is negative', () => {
    const { container } = render(() => h(Pagination, { total: -10 }))
    expect(elementCount(container)).toBe(0)
  })

  it('renders nothing if total value is zero', () => {
    const { container } = render(() => h(Pagination, { total: 0 }))
    expect(elementCount(container)).toBe(0)
  })

  it('renders nothing if total value is 1 and hideWithOnePage is true', () => {
    const { container } = render(() => h(Pagination, { total: 1, hideWithOnePage: true }))
    expect(elementCount(container)).toBe(0)
  })

  it('sets data-layout="responsive" on root when layout="responsive"', () => {
    const { container } = render(() => h(Pagination, { ...defaultProps, layout: 'responsive' }))
    expect(container.querySelector('[data-layout="responsive"]')).toBeTruthy()
  })

  it('preserves data-layout when a custom mod is provided', () => {
    const { container } = render(() =>
      h(Pagination, { ...defaultProps, layout: 'responsive', mod: { 'data-custom': true } }),
    )
    const root = container.querySelector('[data-layout="responsive"]')
    expect(root).toBeTruthy()
    expect(root!.hasAttribute('data-custom')).toBe(true)
  })

  it('renders label with correct default text in responsive mode', () => {
    render(() => h(Pagination, { ...defaultProps, layout: 'responsive' }))
    expect(getByText('Page 1 of 10')).toBeTruthy()
  })

  it('renders label with custom formatLabel in responsive mode', () => {
    render(() =>
      h(Pagination, {
        ...defaultProps,
        layout: 'responsive',
        formatLabel: ({ page, totalPages }: { page: number; totalPages: number }) =>
          `${page}/${totalPages}`,
      }),
    )
    expect(getByText('1/10')).toBeTruthy()
  })

  it('renders items wrapper in responsive mode', () => {
    const { container } = render(() => h(Pagination, { ...defaultProps, layout: 'responsive' }))
    expect(container.querySelector('[data-layout="responsive"]')).toBeTruthy()
  })

  it('renders pages, dots, and controls', () => {
    const wrapper = withProvider(() => h(Pagination, { total: 10, withEdges: true }))
    const buttons = wrapper.findAll('button')

    expect(wrapper.find('.mantine-Pagination-root').exists()).toBe(true)
    expect(buttons.some((button) => button.text() === '1')).toBe(true)
    expect(buttons.some((button) => button.text() === '10')).toBe(true)
    expect(wrapper.find('.mantine-Pagination-dots').exists()).toBe(true)
    expect(wrapper.findAll('[aria-label="Next page"]')).toHaveLength(1)
    expect(wrapper.findAll('[aria-label="First page"]')).toHaveLength(1)
  })

  it('changes uncontrolled page when item is clicked', async () => {
    const onChange = vi.fn()
    const wrapper = withProvider(() => h(Pagination, { total: 10, onChange }))
    const pageFour = wrapper.findAll('button').find((button) => button.text() === '4')!

    await pageFour.trigger('click')
    await nextTick()

    expect(onChange).toHaveBeenCalledWith(4)
    const active = wrapper.find('[aria-current="page"]')
    expect(active.text()).toBe('4')
    expect(active.attributes('data-active')).toBe('true')
  })

  it('supports controlled value and getItemProps', () => {
    const wrapper = withProvider(() =>
      h(Pagination, {
        total: 5,
        modelValue: 3,
        getItemProps: (page: number) => ({ 'data-page': page, children: `Page ${page}` }),
      }),
    )

    const active = wrapper.find('[data-active]')
    expect(active.text()).toBe('Page 3')
    expect(active.attributes('data-page')).toBe('3')
  })

  it('exposes compound root and control components', () => {
    const wrapper = withProvider(() =>
      h(PaginationRoot, { total: 3 }, () => h(PaginationControl, { active: true }, () => 'Custom')),
    )

    expect(wrapper.find('button').text()).toBe('Custom')
    expect(wrapper.find('button').attributes('data-active')).toBe('true')
  })
})
