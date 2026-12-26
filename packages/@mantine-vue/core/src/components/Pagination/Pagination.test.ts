import { describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { getByText, render, tests, userEvent } from '@mantine-vue-tests/core'
import {
  Pagination,
  PaginationControl,
  PaginationItems,
  PaginationLabel,
  PaginationNext,
  PaginationRoot,
} from './index'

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

  it.each([undefined, 5])(
    'disables first and previous controls on the first page (startValue: %s)',
    async (startValue) => {
      const { container } = render(() =>
        h(Pagination, { total: 15, startValue, defaultValue: startValue ?? 1, withEdges: true }),
      )
      const control = (label: string) =>
        container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!

      expect(control('First page').disabled).toBe(true)
      expect(control('Previous page').disabled).toBe(true)
      expect(control('Next page').disabled).toBe(false)
      expect(control('Last page').disabled).toBe(false)

      await userEvent.click(control('Next page'))
      expect(control('First page').disabled).toBe(false)
      await userEvent.click(control('First page'))
      expect(control('Previous page').disabled).toBe(true)
      expect(container.querySelector('[data-active]')!.textContent).toBe(`${startValue ?? 1}`)
    },
  )

  describe('Vue-specific behavior', () => {
    it('updates controls, items and label when root props change after mount', async () => {
      const disabled = ref(false)
      const total = ref(3)
      const itemLabel = ref('page')
      const { container } = render(() =>
        h(
          PaginationRoot,
          {
            total: total.value,
            disabled: disabled.value,
            defaultValue: 3,
            getItemProps: (page: number) => ({ 'aria-label': `${itemLabel.value} ${page}` }),
          },
          () => [h(PaginationItems), h(PaginationNext), h(PaginationLabel)],
        ),
      )
      const buttons = () => Array.from(container.querySelectorAll('button'))
      const next = () => buttons().at(-1)!
      const items = () => buttons().slice(0, -1)

      expect(next().disabled).toBe(true)
      expect(items()).toHaveLength(3)
      expect(container.textContent).toContain('Page 3 of 3')

      total.value = 5
      itemLabel.value = 'item'
      await nextTick()
      expect(next().disabled).toBe(false)
      expect(items()).toHaveLength(5)
      expect(items()[0].getAttribute('aria-label')).toBe('item 1')
      expect(container.textContent).toContain('Page 3 of 5')

      disabled.value = true
      await nextTick()
      expect(next().disabled).toBe(true)
      expect(items().every((item) => item.disabled)).toBe(true)
    })

    it('updates the range when siblings and boundaries change after mount', async () => {
      const siblings = ref(1)
      const boundaries = ref(1)
      const { container } = render(() =>
        h(Pagination, {
          total: 20,
          modelValue: 10,
          withControls: false,
          siblings: siblings.value,
          boundaries: boundaries.value,
        }),
      )
      const pages = () =>
        Array.from(container.querySelectorAll('button')).map((node) => node.textContent)

      expect(pages()).toEqual(['1', '9', '10', '11', '20'])
      siblings.value = 2
      await nextTick()
      expect(pages()).toEqual(['1', '8', '9', '10', '11', '12', '20'])
      boundaries.value = 2
      await nextTick()
      expect(pages()).toEqual(['1', '2', '8', '9', '10', '11', '12', '19', '20'])
    })
  })
})
