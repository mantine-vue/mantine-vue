import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { queryAllByText, render, tests, waitFor } from '@mantine-vue-tests/core'
import { OverflowList } from './OverflowList'

const defaultProps = {
  data: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
  renderItem: (item: string) => h('div', item),
  renderOverflow: (items: string[]) => h('div', `+${items.length}`),
}

const ROOT_CLASS = 'ol-test-root'
const CONTAINER_WIDTH = 100
const ROW_HEIGHT = 20
const OVERFLOW_WIDTH = 20
const ITEM_WIDTHS: Record<string, number> = { A: 10, B: 10, C: 10, D: 10, LONG: 95 }

function makeRect(left: number, top: number, width: number, height: number): DOMRect {
  return {
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    x: left,
    y: top,
    toJSON: () => ({}),
  } as DOMRect
}

function widthOf(el: HTMLElement): number {
  const text = (el.textContent ?? '').trim()
  if (text in ITEM_WIDTHS) {
    return ITEM_WIDTHS[text]
  }
  if (/^\+\d+$/.test(text)) {
    return OVERFLOW_WIDTH
  }
  return 0
}

function isMockedRoot(el: HTMLElement | null): boolean {
  return (
    !!el &&
    typeof el.getAttribute === 'function' &&
    !!el.getAttribute('class')?.includes(ROOT_CLASS)
  )
}

function simulatedRect(el: HTMLElement): DOMRect {
  if (isMockedRoot(el)) {
    return makeRect(0, 0, CONTAINER_WIDTH, ROW_HEIGHT)
  }

  const parent = el.parentElement
  if (!isMockedRoot(parent)) {
    return makeRect(0, 0, widthOf(el), ROW_HEIGHT)
  }

  const children = Array.from(parent!.children) as HTMLElement[]
  let x = 0
  let row = 0
  let result = makeRect(0, 0, 0, 0)

  for (const child of children) {
    const w = widthOf(child)
    if (x > 0 && x + w > CONTAINER_WIDTH) {
      row += 1
      x = 0
    }
    if (child === el) {
      result = makeRect(x, row * ROW_HEIGHT, w, ROW_HEIGHT)
    }
    x += w
  }

  return result
}

const findByText = (text: string) =>
  waitFor(() => {
    expect(queryAllByText(text).length).toBeGreaterThan(0)
  })

describe('@mantine-vue/core/OverflowList', () => {
  tests.itSupportsSystemProps({
    component: OverflowList,
    props: defaultProps,
    varsResolver: true,
    displayName: 'OverflowList',
    stylesApiSelectors: ['root'],
  })

  it('passes data-based index to renderItem when collapseFrom="start" and maxVisibleItems is set', () => {
    const renderItem = vi.fn((item: string) => h('div', item))

    render(() =>
      h(OverflowList, {
        data: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
        collapseFrom: 'start',
        maxVisibleItems: 3,
        renderItem,
        renderOverflow: (items: string[]) => h('div', `+${items.length}`),
      }),
    )

    expect(renderItem.mock.calls).toContainEqual(['8', 7])
    expect(renderItem.mock.calls).toContainEqual(['9', 8])
    expect(renderItem.mock.calls).toContainEqual(['10', 9])
  })

  it('passes data-based index to renderItem when collapseFrom="end" and maxVisibleItems is set', () => {
    const renderItem = vi.fn((item: string) => h('div', item))

    render(() =>
      h(OverflowList, {
        data: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
        collapseFrom: 'end',
        maxVisibleItems: 3,
        renderItem,
        renderOverflow: (items: string[]) => h('div', `+${items.length}`),
      }),
    )

    expect(renderItem.mock.calls).toContainEqual(['1', 0])
    expect(renderItem.mock.calls).toContainEqual(['2', 1])
    expect(renderItem.mock.calls).toContainEqual(['3', 2])
  })

  describe('recompute on data change', () => {
    beforeEach(() => {
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
        function getRect(this: HTMLElement) {
          return simulatedRect(this)
        },
      )
    })

    afterEach(() => {
      vi.restoreAllMocks()
    })

    it('recomputes the visible/overflow split when string data is reordered at the same length', async () => {
      const short = ['A', 'B', 'C', 'D', 'LONG']
      const reordered = ['LONG', 'A', 'B', 'C', 'D']
      const list = (data: string[]) => () =>
        h(OverflowList, {
          class: ROOT_CLASS,
          maxRows: 1,
          gap: 0,
          data,
          renderItem: (item: string) => h('div', item),
          renderOverflow: (items: string[]) => h('div', `+${items.length}`),
        })

      const { rerender } = render(list(short))

      await findByText('+1')
      expect(queryAllByText('A')).toHaveLength(1)

      await rerender(list(reordered))
      await findByText('+5')
      expect(queryAllByText('A')).toHaveLength(0)

      await rerender(list(short))
      await findByText('+1')
      expect(queryAllByText('A')).toHaveLength(1)
    })

    it('recomputes when reordered object data changes identity via getItemKey', async () => {
      const byId = {
        A: { id: 'A', label: 'A' },
        B: { id: 'B', label: 'B' },
        C: { id: 'C', label: 'C' },
        D: { id: 'D', label: 'D' },
        LONG: { id: 'LONG', label: 'LONG' },
      }
      const short = [byId.A, byId.B, byId.C, byId.D, byId.LONG]
      const reordered = [byId.LONG, byId.A, byId.B, byId.C, byId.D]
      const list = (data: Array<{ id: string; label: string }>) => () =>
        h(OverflowList, {
          class: ROOT_CLASS,
          maxRows: 1,
          gap: 0,
          data,
          getItemKey: (item: { id: string }) => item.id,
          renderItem: (item: { label: string }) => h('div', item.label),
          renderOverflow: (items: unknown[]) => h('div', `+${items.length}`),
        })

      const { rerender } = render(list(short))
      await findByText('+1')

      await rerender(list(reordered))
      await findByText('+5')

      await rerender(list(short))
      await findByText('+1')
    })
  })
})
