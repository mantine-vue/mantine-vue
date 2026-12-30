import { describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import type { UseSplitterReturnValue } from './use-splitter'
import {
  fireEvent,
  getAllByRole,
  getByRole,
  getByText,
  render,
  tests,
} from '@mantine-vue-tests/core'
import { Splitter } from './Splitter'

const twoPanes = () => [
  h(Splitter.Pane, { defaultSize: 50, min: 10, key: '1' }, () => 'Left pane'),
  h(Splitter.Pane, { defaultSize: 50, min: 10, key: '2' }, () => 'Right pane'),
]

/** Panes with the given default sizes and labels. */
const panes =
  (sizes: (number | string)[], labels: string[], extra: Record<string, any>[] = []) =>
  () =>
    sizes.map((defaultSize, index) =>
      h(Splitter.Pane, { defaultSize, key: index, ...extra[index] }, () => labels[index]),
    )

const separators = () => getAllByRole('separator')
const paneStyle = (text: string) => getByText(text).style

describe('@mantine-vue/core/Splitter', () => {
  tests.itSupportsSystemProps({
    component: Splitter,
    props: {},
    slots: { default: twoPanes },
    varsResolver: true,
    displayName: 'Splitter',
    stylesApiSelectors: ['root', 'pane', 'handle', 'thumb'],
  })

  it('renders panes with correct content', () => {
    render(() => h(Splitter, null, twoPanes))
    expect(getByText('Left pane')).toBeTruthy()
    expect(getByText('Right pane')).toBeTruthy()
  })

  it('renders separator handles between panes', () => {
    render(() => h(Splitter, null, twoPanes))
    expect(separators()).toHaveLength(1)
  })

  it('renders correct number of handles for 3 panes', () => {
    render(() =>
      h(
        Splitter,
        null,
        panes([33, 34, 33], ['First', 'Second', 'Third'], [{ min: 10 }, { min: 10 }, { min: 10 }]),
      ),
    )
    expect(separators()).toHaveLength(2)
  })

  it('sets data-orientation on handles', () => {
    render(() => h(Splitter, null, twoPanes))
    expect(getByRole('separator').getAttribute('data-orientation')).toBe('horizontal')
  })

  it('merges per-handle styles and props and overrides thumb visibility independently', async () => {
    const onKeydown = vi.fn()
    const onDblclick = vi.fn()
    render(() =>
      h(
        Splitter,
        {
          withHandle: false,
          classNames: { handle: 'shared-handle' },
          styles: { handle: { color: 'red' } },
          getHandleProps: (index: number) => ({
            class: `handle-${index}`,
            style: { backgroundColor: 'blue' },
            mod: { locked: index === 0 },
            withHandle: index === 1,
            disabled: index === 0,
            tabindex: 2,
            'aria-label': `Resize pane ${index + 1}`,
            onKeydown,
            onDblclick,
          }),
        },
        panes([20, 30, 50], ['A', 'B', 'C']),
      ),
    )

    const [first, second] = separators()
    expect(first.classList.contains('shared-handle')).toBe(true)
    expect(first.classList.contains('handle-0')).toBe(true)
    expect(first.style.color).toBe('red')
    expect(first.style.backgroundColor).toBe('blue')
    expect(first.hasAttribute('data-locked')).toBe(true)
    expect(first.hasAttribute('data-disabled')).toBe(true)
    expect(first.getAttribute('aria-disabled')).toBe('true')
    expect(first.getAttribute('aria-label')).toBe('Resize pane 1')
    expect(first.getAttribute('tabindex')).toBe('-1')
    expect(first.getAttribute('data-index')).toBe('0')
    expect(first.children).toHaveLength(0)
    expect(second.getAttribute('data-index')).toBe('1')
    expect(second.getAttribute('tabindex')).toBe('2')
    expect(second.children).toHaveLength(1)

    await fireEvent.keyDown(first, { key: 'ArrowRight' })
    expect(separators()[0].getAttribute('aria-valuenow')).toBe('20')
    await fireEvent.keyDown(separators()[1], { key: 'ArrowRight' })
    expect(separators()[1].getAttribute('aria-valuenow')).toBe('31')
    expect(onKeydown).toHaveBeenCalledTimes(2)
    await fireEvent.dispatch(separators()[1], new MouseEvent('dblclick', { bubbles: true }))
    expect(separators()[1].getAttribute('aria-valuenow')).toBe('30')
    expect(onDblclick).toHaveBeenCalledTimes(1)
  })

  it('uses the root thumb visibility unless a handle overrides it', async () => {
    const { rerender } = render(() => h(Splitter, { getHandleProps: () => ({}) }, twoPanes))
    expect(getByRole('separator').children).toHaveLength(1)
    await rerender(() => h(Splitter, { getHandleProps: () => ({ withHandle: false }) }, twoPanes))
    expect(getByRole('separator').children).toHaveLength(0)
  })

  it('preserves keyed pane content when an earlier pane is removed', async () => {
    const keys = ref(['first', 'second', 'transcript'])
    const sizes: Record<string, number> = { first: 20, second: 30, transcript: 50 }

    render(() =>
      h(Splitter, { sizes: keys.value.length === 3 ? [20, 30, 50] : [40, 60] }, () =>
        keys.value.map((key) =>
          h(Splitter.Pane, { key, defaultSize: sizes[key] }, () =>
            key === 'transcript' ? h('input', { 'aria-label': 'Transcript' }) : key,
          ),
        ),
      ),
    )

    const transcript = getByRole('textbox') as HTMLInputElement
    await fireEvent.change(transcript, 'Updated transcript')

    keys.value = ['second', 'transcript']
    await nextTick()

    expect(getByRole('textbox')).toBe(transcript)
    expect(transcript.value).toBe('Updated transcript')
  })

  it('sets vertical orientation on handles', () => {
    render(() => h(Splitter, { orientation: 'vertical' }, twoPanes))
    expect(getByRole('separator').getAttribute('data-orientation')).toBe('vertical')
  })

  it('sets aria-orientation on handles', () => {
    render(() => h(Splitter, null, twoPanes))
    expect(getByRole('separator').getAttribute('aria-orientation')).toBe('horizontal')
  })

  it('renders percentage panes with percent flex-basis', () => {
    render(() => h(Splitter, null, panes([30, 70], ['Left', 'Right'])))
    expect(paneStyle('Left').flexBasis).toBe('30%')
    expect(paneStyle('Right').flexBasis).toBe('70%')
  })

  it('renders fixed panes with their unit and flexible neighbors with flex-grow', () => {
    render(() => h(Splitter, null, panes(['240px', 60], ['Sidebar', 'Content'])))
    expect(paneStyle('Sidebar').flexGrow).toBe('0')
    expect(paneStyle('Sidebar').flexBasis).toBe('240px')
    expect(paneStyle('Content').flexGrow).toBe('60')

    render(() => h(Splitter, null, panes(['15rem', 60], ['Rem sidebar', 'Rem content'])))
    expect(paneStyle('Rem sidebar').flexGrow).toBe('0')
    expect(paneStyle('Rem sidebar').flexBasis).toBe('15rem')
  })

  it('uses pixel-mode flex styles when only step or min uses a fixed unit', () => {
    render(() => h(Splitter, { step: '10px' }, panes([1, 1], ['Step left', 'Step right'])))
    expect(paneStyle('Step left').flexGrow).toBe('1')
    expect(paneStyle('Step right').flexGrow).toBe('1')

    render(() => h(Splitter, null, panes([1, 1], ['Min left', 'Min right'], [{ min: '100px' }])))
    expect(paneStyle('Min left').flexGrow).toBe('1')
    expect(paneStyle('Min right').flexGrow).toBe('1')
  })

  it('resets adjacent panes to their default ratio when their handle is double-clicked', async () => {
    const splitterRef = ref<UseSplitterReturnValue | null>(null)
    render(() => h(Splitter, { splitterRef }, panes([20, 30, 50], ['A', 'B', 'C'])))

    splitterRef.value!.setSizes([10, 20, 70])
    await nextTick()

    await fireEvent.dispatch(separators()[0], new MouseEvent('dblclick', { bubbles: true }))

    expect(splitterRef.value!.sizes).toEqual([12, 18, 70])
  })

  it('does not reset on double click when resetOnDoubleClick is false', async () => {
    const splitterRef = ref<UseSplitterReturnValue | null>(null)
    render(() =>
      h(Splitter, { splitterRef, resetOnDoubleClick: false }, panes([20, 30, 50], ['A', 'B', 'C'])),
    )

    splitterRef.value!.setSizes([10, 20, 70])
    await nextTick()

    await fireEvent.dispatch(separators()[0], new MouseEvent('dblclick', { bubbles: true }))

    expect(splitterRef.value!.sizes).toEqual([10, 20, 70])
  })

  describe('Vue-specific behavior', () => {
    it('supports static template attributes on panes', async () => {
      const splitterRef = ref<UseSplitterReturnValue | null>(null)
      render(() =>
        h(Splitter, { splitterRef }, () => [
          h(Splitter.Pane, { 'default-size': '30', collapsible: '' } as any, () => 'Static left'),
          h(Splitter.Pane, { 'default-size': '70', min: '10' } as any, () => 'Static right'),
        ]),
      )
      expect(splitterRef.value!.sizes).toEqual([30, 70])
      expect(paneStyle('Static left').flexBasis).toBe('30%')
      splitterRef.value!.collapse(0)
      await nextTick()
      expect(splitterRef.value!.sizes).toEqual([0, 100])
    })

    it('keeps handle values in sync with panes on the first render', () => {
      render(() => h(Splitter, null, panes([30, 70], ['A', 'B'])))
      expect(getByRole('separator').getAttribute('aria-valuenow')).toBe('30')
    })

    it('supports keyboard resizing with regular and shifted steps', async () => {
      const onSizeChange = vi.fn()
      const splitterRef = ref<UseSplitterReturnValue | null>(null)
      render(() =>
        h(
          Splitter,
          { splitterRef, step: 2, shiftStep: 8, onSizeChange },
          panes([50, 50], ['1', '2']),
        ),
      )

      await fireEvent.keyDown(getByRole('separator'), { key: 'ArrowRight' })
      expect(splitterRef.value!.sizes).toEqual([52, 48])
      await fireEvent.keyDown(getByRole('separator'), { key: 'ArrowLeft', shiftKey: true })
      expect(splitterRef.value!.sizes).toEqual([44, 56])
      expect(onSizeChange).toHaveBeenCalledTimes(2)
    })

    it('collapses and restores collapsible panes through the controller', async () => {
      const splitterRef = ref<UseSplitterReturnValue | null>(null)
      const onCollapseChange = vi.fn()
      render(() =>
        h(
          Splitter,
          { splitterRef, onCollapseChange },
          panes([40, 60], ['A', 'B'], [{ collapsible: true }, { min: 10 }]),
        ),
      )

      splitterRef.value!.collapse(0)
      await nextTick()
      expect(splitterRef.value!.sizes).toEqual([0, 100])
      expect(splitterRef.value!.collapsed).toEqual([true, false])
      splitterRef.value!.expand(0)
      await nextTick()
      expect(splitterRef.value!.sizes).toEqual([40, 60])
      expect(onCollapseChange).toHaveBeenNthCalledWith(1, 0, true)
      expect(onCollapseChange).toHaveBeenNthCalledWith(2, 0, false)
    })

    it('renders the #handleIcon slot in the handle, it wins over the handleIcon prop', async () => {
      const { container, rerender } = render(() =>
        h(
          Splitter,
          { withHandle: true },
          { default: twoPanes, handleIcon: () => h('span', { class: 'slot-handle' }, '::') },
        ),
      )
      expect(container.querySelector('.slot-handle')).not.toBe(null)

      await rerender(() =>
        h(
          Splitter,
          { withHandle: true, handleIcon: h('span', { class: 'prop-handle' }, '::') },
          { default: twoPanes, handleIcon: () => h('span', { class: 'slot-handle' }, '::') },
        ),
      )
      expect(container.querySelector('.slot-handle')).not.toBe(null)
      expect(container.querySelector('.prop-handle')).toBe(null)
    })
  })

  describe.each(['nearest', 'equal'] as const)(
    'collapse with %s redistribution',
    (redistribute) => {
      function setup(paneProps: Record<string, any>[], step?: number) {
        const onCollapseChange = vi.fn()
        const onSizeChange = vi.fn()
        const { container } = render(() =>
          h(Splitter, { step, redistribute, onSizeChange, onCollapseChange, id: 'splitter' }, () =>
            paneProps.map((pane, index) => h(Splitter.Pane, { ...pane, key: index } as any)),
          ),
        )
        vi.spyOn(container.querySelector('#splitter')!, 'getBoundingClientRect').mockReturnValue(
          new DOMRect(0, 0, 1000, 600),
        )

        const press = (index: number, key: string) =>
          fireEvent.keyDown(separators()[index], { key })
        const dragTo = async (clientX: number) => {
          separators()[0].dispatchEvent(
            new MouseEvent('pointerdown', { bubbles: true, clientX: 300 }),
          )
          document.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, clientX }))
          await nextTick()
        }
        return { press, dragTo, onSizeChange, onCollapseChange }
      }

      it('snaps a pane to zero when dragged below its minimum', async () => {
        const { dragTo, onSizeChange, onCollapseChange } = setup([
          { defaultSize: 30, min: 15, collapsible: true },
          { defaultSize: 70 },
        ])
        await dragTo(100)
        expect(onSizeChange).toHaveBeenLastCalledWith([0, 100])
        expect(onCollapseChange).toHaveBeenCalledWith(0, true)
      })

      it('continues borrowing from farther panes after collapse', async () => {
        const { press, onSizeChange } = setup(
          [
            { defaultSize: 30 },
            { defaultSize: 20, min: 15, collapsible: true },
            { defaultSize: 50, min: 10 },
          ],
          40,
        )
        await press(0, 'ArrowRight')
        expect(onSizeChange).toHaveBeenLastCalledWith([70, 0, 30])
        await press(0, 'ArrowRight')
        expect(onSizeChange).toHaveBeenLastCalledWith([90, 0, 10])
      })

      it('does not collapse when the growing pane cannot absorb the freed space', async () => {
        const { press, onSizeChange } = setup(
          [
            { defaultSize: 70, max: 95 },
            { defaultSize: 30, min: 15, collapsible: true },
          ],
          20,
        )
        await press(0, 'ArrowRight')
        expect(onSizeChange).toHaveBeenLastCalledWith([85, 15])
      })

      it('keeps the pane open at the exact collapse threshold', async () => {
        const { dragTo, onSizeChange } = setup([
          { defaultSize: 30, min: 16, collapsible: true },
          { defaultSize: 70 },
        ])
        await dragTo(160)
        expect(onSizeChange).toHaveBeenLastCalledWith([16, 84])
      })

      it('reopens a collapsed pane at its minimum', async () => {
        const { press, onSizeChange } = setup(
          [{ defaultSize: 85 }, { defaultSize: 15, min: 15, collapsible: true }],
          1,
        )
        await press(0, 'ArrowRight')
        expect(onSizeChange).toHaveBeenLastCalledWith([100, 0])
        await press(0, 'ArrowLeft')
        expect(onSizeChange).toHaveBeenLastCalledWith([85, 15])
      })

      it('restores the middle pane from the side that grew', async () => {
        const { press, onSizeChange } = setup(
          [
            { defaultSize: 40, min: 35 },
            { defaultSize: 20, min: 15, collapsible: true },
            { defaultSize: 40 },
          ],
          12,
        )
        await press(1, 'ArrowLeft')
        expect(onSizeChange).toHaveBeenLastCalledWith([40, 0, 60])
        await press(1, 'Enter')
        expect(onSizeChange).toHaveBeenLastCalledWith([40, 20, 40])
      })

      it('restores a distant donor when the intervening pane is at its minimum', async () => {
        const { press, onSizeChange } = setup(
          [
            { defaultSize: 20, collapsible: true },
            { defaultSize: 10, min: 10 },
            { defaultSize: 70 },
          ],
          20,
        )
        await press(1, 'ArrowLeft')
        expect(onSizeChange).toHaveBeenLastCalledWith([0, 10, 90])
        await press(0, 'Enter')
        expect(onSizeChange).toHaveBeenLastCalledWith([20, 10, 70])
      })

      it('can draw from a farther pane when reopening at the minimum', async () => {
        const { press, onSizeChange } = setup(
          [
            { defaultSize: 40 },
            { defaultSize: 0, min: 20, collapsible: true },
            { defaultSize: 10, min: 10, collapsible: true },
            { defaultSize: 50, min: 40 },
          ],
          20,
        )
        await press(1, 'ArrowRight')
        expect(onSizeChange).toHaveBeenLastCalledWith([40, 20, 0, 40])
      })

      it('remembers the size of each collapsed pane independently', async () => {
        const { press, dragTo, onSizeChange } = setup(
          [
            { defaultSize: 20, collapsible: true },
            { defaultSize: 40 },
            { defaultSize: 20, min: 10 },
            { defaultSize: 20, collapsible: true },
          ],
          30,
        )
        await dragTo(400)
        await press(0, 'Enter')
        await press(1, 'ArrowRight')
        await press(0, 'Enter')
        expect(onSizeChange).toHaveBeenLastCalledWith([30, 60, 10, 0])
      })

      it('takes the remainder from the farther pane when dragging beyond collapse', async () => {
        const { dragTo, onSizeChange } = setup([
          { defaultSize: 30, max: 60 },
          { defaultSize: 20, min: 15, collapsible: true },
          { defaultSize: 50 },
        ])
        await dragTo(510)
        expect(onSizeChange).toHaveBeenLastCalledWith([51, 0, 49])
      })

      it('collapses fractional sizes when the receiving pane can grow to 100%', async () => {
        const { press, onSizeChange } = setup(
          [
            { defaultSize: 30.1, min: 15, collapsible: true },
            { defaultSize: 69.9, max: 100 },
          ],
          15.2,
        )
        await press(0, 'ArrowLeft')
        expect(onSizeChange).toHaveBeenLastCalledWith([0, 100])
      })
    },
  )
})
