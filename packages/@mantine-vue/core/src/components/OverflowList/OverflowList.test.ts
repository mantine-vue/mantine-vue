import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import { queryAllByText, render, tests, waitFor } from '@mantine-vue-tests/core'
import { OverflowList } from './OverflowList'

const defaultProps = {
  data: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
  renderItem: (item: string) => h('div', item),
  renderOverflow: (items: string[]) => h('div', `+${items.length}`),
}

const ROOT_CLASS = 'ol-test-root'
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

function simulatedRect(el: HTMLElement, containerWidth: number): DOMRect {
  if (isMockedRoot(el)) {
    const height = el.lastElementChild?.getBoundingClientRect().bottom ?? ROW_HEIGHT
    return makeRect(0, 0, containerWidth, height)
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
    if (x > 0 && x + w > containerWidth && !parent!.hasAttribute('data-single-row')) {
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

  describe('layout measurement', () => {
    let containerWidth: number

    beforeEach(() => {
      containerWidth = 100
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
        function getRect(this: HTMLElement) {
          return simulatedRect(this, containerWidth)
        },
      )
    })

    afterEach(() => {
      vi.restoreAllMocks()
      vi.unstubAllGlobals()
      vi.useRealTimers()
    })

    it.each([1, 2])(
      'updates the indicator before the next frame when the container is resized with maxRows=%i',
      async (maxRows) => {
        vi.useFakeTimers()
        let callback: ResizeObserverCallback
        const observer = { observe: vi.fn(), unobserve: vi.fn(), disconnect: vi.fn() }
        vi.stubGlobal(
          'ResizeObserver',
          vi.fn(function ResizeObserverMock(cb: ResizeObserverCallback) {
            callback = cb
            return observer
          }),
        )
        const settle = async () => {
          for (let i = 0; i < 20; i += 1) {
            await nextTick()
          }
        }

        const firstRow = maxRows === 2 ? ['LONG'] : []
        const { container } = render(() =>
          h(OverflowList, {
            ...defaultProps,
            class: ROOT_CLASS,
            gap: 0,
            maxRows,
            data: [...firstRow, 'A', 'B', 'C', 'D', 'LONG'],
          }),
        )
        await settle()
        const root = container.querySelector(`.${ROOT_CLASS}`)!
        const indicator = root.lastElementChild
        const notify = () =>
          callback([{ target: root } as unknown as ResizeObserverEntry], observer as any)
        expect(root.textContent).toBe(`${firstRow.join('')}ABCD+1`)
        expect(root.hasAttribute('data-single-row')).toBe(maxRows === 1)
        observer.observe.mockClear()
        observer.disconnect.mockClear()

        containerWidth = 50
        notify()
        await settle()
        expect(root.textContent).toBe(`${firstRow.join('')}ABC+2`)
        expect(root.lastElementChild).toBe(indicator)
        expect(root.getBoundingClientRect().height).toBe(ROW_HEIGHT * maxRows)

        expect(observer.disconnect).toHaveBeenCalled()
        expect(observer.observe).not.toHaveBeenCalled()
        vi.advanceTimersToNextFrame()
        expect(observer.observe).toHaveBeenCalledWith(root)

        observer.disconnect.mockClear()
        notify()
        await settle()
        expect(observer.disconnect).not.toHaveBeenCalled()
      },
    )

    it('recomputes when maxVisibleItems changes', async () => {
      const list = (maxVisibleItems: number) => () =>
        h(OverflowList, {
          ...defaultProps,
          class: ROOT_CLASS,
          gap: 0,
          maxVisibleItems,
          data: ['A', 'B', 'C', 'D'],
        })
      const { rerender } = render(list(2))
      await findByText('+2')
      await rerender(list(3))
      await findByText('+1')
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
