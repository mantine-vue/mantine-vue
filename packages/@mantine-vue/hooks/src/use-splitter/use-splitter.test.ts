import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, h, nextTick, reactive, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import {
  useSplitter,
  type SplitterPaneSize,
  type UseSplitterOptions,
  type UseSplitterPanel,
  type UseSplitterReturnValue,
} from './use-splitter'

let wrappers: VueWrapper[] = []

beforeEach(() => {
  // jsdom does not implement ResizeObserver, the hook measures the container once it is attached
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
})

afterEach(() => {
  wrappers.forEach((wrapper) => wrapper.unmount())
  wrappers = []
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function mountSplitter(options: UseSplitterOptions) {
  let splitter!: UseSplitterReturnValue
  const state = reactive({ disabled: false })
  const wrapper = mount(
    defineComponent({
      setup() {
        splitter = useSplitter(options)
        return () =>
          h(
            'div',
            { ref: splitter.ref },
            options.panels.slice(1).map((_, index) => {
              const { onKeyDown, onDoubleClick, tabIndex, ...props } = splitter.getHandleProps({
                index,
                disabled: index === 0 && state.disabled,
              })
              return h('div', {
                ...props,
                tabindex: tabIndex,
                onKeydown: onKeyDown,
                onDblclick: onDoubleClick,
              })
            }),
          )
      },
    }),
    { attachTo: document.body },
  )
  wrappers.push(wrapper)

  const handle = (index = 0) => wrapper.findAll('[role="separator"]')[index]
  const pointerDown = async (clientX: number, index = 0) => {
    handle(index).element.dispatchEvent(
      new MouseEvent('pointerdown', { bubbles: true, button: 0, clientX }),
    )
    await nextTick()
  }
  const pointerUp = async (clientX: number) => {
    document.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, clientX }))
    await nextTick()
  }
  return {
    wrapper,
    splitter,
    state,
    handle,
    value: (index = 0) => handle(index).attributes('aria-valuenow'),
    press: (key: string, init: KeyboardEventInit = {}, index = 0) =>
      handle(index).trigger('keydown', { key, ...init }),
    pointerDown,
    pointerUp,
    async drag(from: number, to: number, index = 0) {
      await pointerDown(from, index)
      await pointerUp(to)
    },
  }
}

const mockRect = (width: number) =>
  vi
    .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
    .mockReturnValue(new DOMRect(0, 0, width, 600))

const halves = () => [{ defaultSize: 50 }, { defaultSize: 50 }]

describe('@mantine-vue/hooks/use-splitter', () => {
  it('returns correct initial state', () => {
    const { splitter } = mountSplitter({ panels: [{ defaultSize: 30 }, { defaultSize: 70 }] })
    expect(splitter.sizes.value).toEqual([30, 70])
    expect(splitter.collapsed.value).toEqual([false, false])
    expect(splitter.activeHandle.value).toBe(-1)
    expect(splitter.pixelMode.value).toBe(false)
  })

  it('returns handle props with correct ARIA attributes', () => {
    const { splitter } = mountSplitter({
      panels: [{ defaultSize: 50, min: 10, max: 80 }, { defaultSize: 50 }],
    })
    expect(splitter.getHandleProps({ index: 0 })).toMatchObject({
      role: 'separator',
      'aria-orientation': 'horizontal',
      'aria-valuenow': 50,
      'aria-valuemin': 10,
      'aria-valuemax': 80,
      tabIndex: 0,
      'data-orientation': 'horizontal',
    })
  })

  it('sets sizes, collapses, expands and toggles panels programmatically', () => {
    const onCollapseChange = vi.fn()
    const { splitter } = mountSplitter({
      panels: [{ defaultSize: 30, collapsible: true }, { defaultSize: 70 }],
      onCollapseChange,
    })
    splitter.collapse(1)
    expect(splitter.sizes.value).toEqual([30, 70])
    splitter.collapse(0)
    expect(splitter.sizes.value).toEqual([0, 100])
    expect(splitter.collapsed.value).toEqual([true, false])
    expect(onCollapseChange).toHaveBeenLastCalledWith(0, true)
    splitter.expand(0)
    expect(splitter.sizes.value).toEqual([30, 70])
    expect(onCollapseChange).toHaveBeenLastCalledWith(0, false)
    splitter.setSizes([40, 60])
    splitter.toggleCollapse(0)
    splitter.toggleCollapse(0)
    expect(splitter.sizes.value).toEqual([40, 60])
  })

  it('supports arrow, shift+arrow, Home and End keys', async () => {
    const { press, value } = mountSplitter({
      panels: [{ defaultSize: 50, min: 20, max: 80 }, { defaultSize: 50 }],
    })
    await press('ArrowRight')
    expect(value()).toBe('51')
    await press('ArrowLeft')
    expect(value()).toBe('50')
    await press('ArrowRight', { shiftKey: true })
    expect(value()).toBe('60')
    await press('Home')
    expect(value()).toBe('20')
    await press('End')
    expect(value()).toBe('80')
    await press('ArrowRight')
    expect(value()).toBe('80')
  })

  it('supports custom step and shiftStep', async () => {
    const { press, value } = mountSplitter({ panels: halves(), step: 5, shiftStep: 20 })
    await press('ArrowRight')
    expect(value()).toBe('55')
    await press('ArrowRight', { shiftKey: true })
    expect(value()).toBe('75')
  })

  it('handles RTL and vertical keyboard navigation', async () => {
    const rtl = mountSplitter({ panels: halves(), dir: 'rtl' })
    await rtl.press('ArrowRight')
    expect(rtl.value()).toBe('49')

    const vertical = mountSplitter({ panels: halves(), orientation: 'vertical' })
    await vertical.press('ArrowDown')
    expect(vertical.value()).toBe('51')
    await vertical.press('ArrowUp')
    expect(vertical.value()).toBe('50')
  })

  it('ignores wrong-axis arrow keys without preventing default', () => {
    const { handle } = mountSplitter({ panels: halves() })
    const dispatch = (key: string) =>
      handle().element.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
      )
    expect(dispatch('ArrowUp')).toBe(true)
    expect(dispatch('ArrowDown')).toBe(true)
    expect(dispatch('ArrowRight')).toBe(false)
  })

  it('does not respond to interactions when enabled is false', async () => {
    const { press, value } = mountSplitter({ panels: halves(), enabled: false })
    await press('ArrowRight')
    expect(value()).toBe('50')
  })

  it('disables only the specified handle and restores its interactions', async () => {
    const { press, value, handle, state } = mountSplitter({
      panels: [{ defaultSize: 20, collapsible: true }, { defaultSize: 30 }, { defaultSize: 50 }],
    })
    state.disabled = true
    await nextTick()
    expect(handle().attributes()).toMatchObject({ 'aria-disabled': 'true', tabindex: '-1' })
    expect(handle(1).attributes('aria-disabled')).toBeUndefined()

    await press('ArrowRight', {}, 1)
    expect(value(1)).toBe('31')
    for (const key of ['ArrowRight', 'Home', 'End', 'Enter']) {
      await press(key)
      expect(value()).toBe('20')
    }
    await handle().trigger('dblclick')
    expect(value()).toBe('20')

    state.disabled = false
    await nextTick()
    await press('ArrowRight')
    expect(value()).toBe('21')
    await handle().trigger('dblclick')
    expect(value()).toBe('20')
  })

  it('blocks disabled pointer drags and cancels a drag when its handle becomes disabled', async () => {
    mockRect(1000)
    const onSizeChange = vi.fn()
    const onResizeStart = vi.fn()
    const onResizeEnd = vi.fn()
    const { state, handle, pointerDown, pointerUp } = mountSplitter({
      panels: halves(),
      onSizeChange,
      onResizeStart,
      onResizeEnd,
    })
    state.disabled = true
    await nextTick()
    await pointerDown(500)
    await pointerUp(600)
    expect(onResizeStart).not.toHaveBeenCalled()
    expect(onSizeChange).not.toHaveBeenCalled()

    state.disabled = false
    await nextTick()
    await pointerDown(500)
    expect(handle().attributes('data-active')).toBeDefined()
    await pointerUp(600)
    expect(onResizeEnd).toHaveBeenLastCalledWith(0, [60, 40])
    onSizeChange.mockClear()
    onResizeEnd.mockClear()

    await pointerDown(500)
    document.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX: 700 }))
    state.disabled = true
    await nextTick()
    await new Promise((resolve) => requestAnimationFrame(resolve))
    expect(handle().attributes('data-active')).toBeUndefined()
    expect(document.body.style.cursor).toBe('')
    expect(onResizeEnd).toHaveBeenCalledTimes(1)
    expect(onResizeEnd).toHaveBeenCalledWith(0, [60, 40])
    await pointerUp(600)
    expect(onSizeChange).not.toHaveBeenCalled()
    expect(onResizeEnd).toHaveBeenCalledTimes(1)
  })

  it('calls onSizeChange in controlled mode without changing sizes', async () => {
    const onSizeChange = vi.fn()
    const { press, value } = mountSplitter({ panels: halves(), sizes: [50, 50], onSizeChange })
    await press('ArrowRight')
    expect(onSizeChange).toHaveBeenCalledWith([51, 49])
    expect(value()).toBe('50')
  })

  it('reads reactive options at the time of use', async () => {
    const step = ref<number>(1)
    const orientation = ref<'horizontal' | 'vertical'>('horizontal')
    const sizes = ref<SplitterPaneSize[]>([50, 50])
    const { press, value, handle } = mountSplitter({
      panels: halves(),
      sizes,
      onSizeChange: (next) => (sizes.value = next),
      get step() {
        return step.value
      },
      get orientation() {
        return orientation.value
      },
    })
    step.value = 5
    await press('ArrowRight')
    expect(value()).toBe('55')
    orientation.value = 'vertical'
    await nextTick()
    expect(handle().attributes('aria-orientation')).toBe('vertical')
    await press('ArrowDown')
    expect(sizes.value).toEqual([60, 40])
  })

  it('uses default sizes for panels that are added later', async () => {
    const count = ref(2)
    const panels = computed(() =>
      [{ defaultSize: 40 }, { defaultSize: 30 }, { defaultSize: 30 }].slice(0, count.value),
    )
    const { splitter } = mountSplitter({
      get panels() {
        return panels.value
      },
    })
    splitter.setSizes([50, 20])
    count.value = 3
    await nextTick()
    expect(splitter.sizes.value).toEqual([50, 20, 30])
    count.value = 1
    await nextTick()
    expect(splitter.sizes.value).toEqual([50])
  })

  it('does not expand when neighbor has no space to give', () => {
    const onCollapseChange = vi.fn()
    const { splitter } = mountSplitter({
      panels: [
        { defaultSize: 30, collapsible: true },
        { defaultSize: 70, min: 100 },
      ],
      onCollapseChange,
    })
    splitter.collapse(0)
    onCollapseChange.mockClear()
    splitter.expand(0)
    expect(splitter.sizes.value).toEqual([0, 100])
    expect(onCollapseChange).not.toHaveBeenCalled()
  })

  it('cleans up body styles on unmount during an active drag', async () => {
    const { wrapper, pointerDown } = mountSplitter({ panels: halves() })
    await pointerDown(100)
    expect(document.body.style.cursor).toBe('col-resize')
    wrapper.unmount()
    expect(document.body.style.cursor).toBe('')
    expect(document.body.style.userSelect).toBe('')
  })

  it('does not change sizes when the container has zero measured size', async () => {
    const { drag, splitter } = mountSplitter({ panels: halves() })
    await drag(100, 300)
    expect(splitter.sizes.value).toEqual([50, 50])
  })

  describe('redistribute', () => {
    it.each([
      ['nearest', [26, 20, 54], [0, 20, 0], 10, 0, 'ArrowRight', [36, 20, 44]],
      ['nearest', [20, 30, 50], [0, 10, 10], 25, 0, 'ArrowRight', [45, 10, 45]],
      ['nearest', [50, 20, 30], [10, 20, 0], 15, 1, 'ArrowLeft', [35, 20, 45]],
      ['equal', [20, 40, 40], [0, 0, 0], 20, 0, 'ArrowRight', [40, 30, 30]],
      ['equal', [20, 20, 60], [0, 20, 0], 10, 0, 'ArrowRight', [30, 20, 50]],
    ] as const)(
      '%s: resizes %j with minimums %j',
      async (redistribute, defaults, mins, step, index, key, expected) => {
        const { press, splitter } = mountSplitter({
          panels: defaults.map((defaultSize, i) => ({ defaultSize, min: mins[i] })),
          redistribute,
          step,
        })
        await press(key, {}, index)
        expect(splitter.sizes.value).toEqual(expected)
      },
    )

    it('calls custom function with resolved input and uses returned sizes', async () => {
      const redistribute = vi.fn(() => [50, 10, 40])
      const { press, splitter } = mountSplitter({
        panels: [{ defaultSize: 30 }, { defaultSize: 40, min: 40 }, { defaultSize: 30 }],
        redistribute,
        step: 5,
      })
      await press('ArrowRight')
      expect(redistribute).toHaveBeenCalledWith(
        expect.objectContaining({ sizes: [30, 40, 30], handleIndex: 0, delta: 5 }),
      )
      expect(splitter.sizes.value).toEqual([50, 10, 40])
    })
  })

  describe('CSS units', () => {
    const fixed = (extra: Partial<UseSplitterPanel> = {}): UseSplitterPanel[] => [
      { defaultSize: '240px', ...extra },
      { defaultSize: 60, min: 0 },
    ]
    const mountFixed = async (options: UseSplitterOptions) => {
      mockRect(1000)
      const result = mountSplitter(options)
      await nextTick()
      return result
    }

    it('preserves declared units and reports pixels via aria-valuenow', async () => {
      const { splitter, value } = await mountFixed({ panels: fixed() })
      expect(splitter.sizes.value).toEqual(['240px', 60])
      expect(splitter.pixelMode.value).toBe(true)
      expect(value()).toBe('240')
    })

    it('resolves rem sizes to pixels using root font-size', async () => {
      const { value } = await mountFixed({
        panels: [{ defaultSize: '10rem' }, { defaultSize: 50 }],
      })
      expect(value()).toBe('160')
    })

    it.each([
      ['10px', '250'],
      [1, '250'],
      ['1%', '250'],
      ['1rem', '256'],
    ] as const)('applies %s keyboard step to a fixed pane', async (step, expected) => {
      const { press, value } = await mountFixed({ panels: fixed(), step })
      await press('ArrowRight')
      expect(value()).toBe(expected)
    })

    it('clamps a fixed pane to its pixel max', async () => {
      const { press, value } = await mountFixed({ panels: fixed({ max: '300px' }), step: '100px' })
      await press('ArrowRight')
      expect(value()).toBe('300')
    })

    it('updates the fixed pane in pixels and the flexible neighbor in percent on drag', async () => {
      const { drag, splitter } = await mountFixed({ panels: fixed({ defaultSize: '200px' }) })
      await drag(100, 150)
      expect(splitter.sizes.value[0]).toBe('250px')
      expect(splitter.sizes.value[1] as number).toBeCloseTo(75)
    })

    it('respects RTL when dragging a fixed pane', async () => {
      const { drag, splitter } = await mountFixed({
        dir: 'rtl',
        panels: fixed({ defaultSize: '200px' }),
      })
      await drag(100, 150)
      expect(splitter.sizes.value[0]).toBe('150px')
    })

    it('collapses and expands a fixed pane preserving its unit', async () => {
      const { splitter } = await mountFixed({ panels: fixed({ collapsible: true }) })
      splitter.collapse(0)
      expect(splitter.sizes.value[0]).toBe('0px')
      expect(splitter.collapsed.value).toEqual([true, false])
      splitter.expand(0)
      expect(splitter.sizes.value[0]).toBe('240px')
      expect(splitter.collapsed.value).toEqual([false, false])
    })

    it('restores a fixed pane to its original px after it collapses mid-drag', async () => {
      const { drag, splitter } = await mountFixed({
        panels: fixed({ collapsible: true, collapseThreshold: '120px', min: '0px' }),
      })
      await drag(300, 100)
      expect(splitter.sizes.value[0]).toBe('0px')
      splitter.expand(0)
      expect(splitter.sizes.value[0]).toBe('240px')
    })

    it('moves the handle between two flexible panes next to a fixed pane', async () => {
      const { drag, splitter } = await mountFixed({
        panels: [{ defaultSize: '240px' }, { defaultSize: 50 }, { defaultSize: 50 }],
      })
      await drag(100, 200, 1)
      expect(splitter.sizes.value[0]).toBe('240px')
      expect(splitter.sizes.value[1] as number).toBeCloseTo(48)
      expect(splitter.sizes.value[2] as number).toBeCloseTo(28)
    })

    it('enables pixel mode when only collapseThreshold uses a fixed unit', async () => {
      const { value } = await mountFixed({
        panels: [
          { defaultSize: 30, collapsible: true, collapseThreshold: '120px' },
          { defaultSize: 70 },
        ],
      })
      expect(value()).toBe('300')
    })

    it('keeps the unscaled total of fixed panes that overflow the container', async () => {
      const panels = (): UseSplitterPanel[] => [{ defaultSize: '600px' }, { defaultSize: '600px' }]
      const noop = await mountFixed({ panels: panels() })
      await noop.drag(100, 100)
      expect(noop.splitter.sizes.value).toEqual(['600px', '600px'])

      const dragged = await mountFixed({ panels: panels() })
      await dragged.drag(100, 150)
      expect(dragged.splitter.sizes.value).toEqual(['660px', '540px'])

      const pressed = await mountFixed({ panels: panels(), step: '10px' })
      await pressed.press('ArrowRight')
      expect(pressed.splitter.sizes.value).toEqual(['612px', '588px'])
    })

    it('encodes the absolute fixed size when a drag hands space to a flexible pane', async () => {
      const { drag, splitter } = await mountFixed({
        panels: [{ defaultSize: '1200px' }, { defaultSize: 1, min: 0 }],
      })
      await drag(300, 100)
      expect(splitter.sizes.value[0]).toBe('800px')
      expect(splitter.sizes.value[1] as number).toBeCloseTo(20)
    })

    it('re-encodes untouched panes when a drag clears the overflow', async () => {
      const { drag, splitter } = await mountFixed({
        panels: [
          { defaultSize: '600px' },
          { defaultSize: '600px' },
          { defaultSize: 1, min: 0 },
          { defaultSize: 1, min: 0 },
        ],
      })
      await drag(300, 100, 1)
      expect(splitter.sizes.value.slice(0, 2)).toEqual(['500px', '300px'])
      expect(splitter.sizes.value[2] as number).toBeCloseTo(20)
      expect(splitter.sizes.value[3] as number).toBeCloseTo(0)
    })
  })

  describe('reset', () => {
    it('restores adjacent panels to their default ratio and leaves other panels untouched', () => {
      const { splitter } = mountSplitter({
        panels: [{ defaultSize: 20 }, { defaultSize: 30 }, { defaultSize: 50 }],
      })
      splitter.setSizes([10, 20, 70])
      splitter.reset(0)
      expect(splitter.sizes.value).toEqual([12, 18, 70])
    })

    it('clamps adjacent panels to their min constraints', () => {
      const { splitter } = mountSplitter({
        panels: [{ defaultSize: 20 }, { defaultSize: 60, min: 50 }, { defaultSize: 20 }],
      })
      splitter.setSizes([55, 5, 40])
      splitter.reset(0)
      expect(splitter.sizes.value).toEqual([10, 50, 40])
    })

    it('is triggered by double click unless resetOnDoubleClick is false', async () => {
      const enabled = mountSplitter({ panels: halves() })
      await enabled.press('ArrowRight')
      await enabled.handle().trigger('dblclick')
      expect(enabled.value()).toBe('50')

      const disabled = mountSplitter({ panels: halves(), resetOnDoubleClick: false })
      await disabled.press('ArrowRight')
      await disabled.handle().trigger('dblclick')
      expect(disabled.value()).toBe('51')
    })
  })

  describe.each(['nearest', 'equal'] as const)(
    'collapse with %s redistribution',
    (redistribute) => {
      function setup(panels: UseSplitterPanel[], step?: UseSplitterOptions['step']) {
        const onCollapseChange = vi.fn()
        const onSizeChange = vi.fn()
        const { wrapper, press, drag } = mountSplitter({
          panels,
          step,
          redistribute,
          onCollapseChange,
          onSizeChange,
        })
        const setWidth = (width: number) =>
          vi
            .spyOn(wrapper.element, 'getBoundingClientRect')
            .mockReturnValue(new DOMRect(0, 0, width, 600))
        setWidth(1000)

        return {
          press: (index: number, key: string) => press(key, {}, index),
          dragTo: (clientX: number) => drag(300, clientX),
          setWidth,
          onSizeChange,
          onCollapseChange,
        }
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

      it('preserves the size of a farther flexible pane when a fixed pane collapses', async () => {
        const { press, onSizeChange } = setup(
          [
            { defaultSize: 1, max: '700px' },
            { defaultSize: '200px', min: '100px', collapseThreshold: '150px', collapsible: true },
            { defaultSize: 1 },
          ],
          '110px',
        )
        await press(0, 'ArrowRight')
        expect(onSizeChange).toHaveBeenLastCalledWith([60, '0px', 40])
      })

      it('keeps flexible panes filling small amounts of remaining space', async () => {
        const { press, onSizeChange } = setup(
          [{ defaultSize: '900px' }, { defaultSize: 19 }, { defaultSize: 1 }],
          '95px',
        )
        await press(0, 'ArrowRight')
        const [fixed, first, second] = onSizeChange.mock.calls[0][0]
        expect(fixed).toBe('995px')
        expect(first + second).toBeGreaterThanOrEqual(1)
      })

      it('restores the actual space a flexible pane occupied before collapse', async () => {
        const { press, onSizeChange } = setup(
          [{ defaultSize: '900px' }, { defaultSize: 1, collapsible: true }],
          '95px',
        )
        await press(0, 'ArrowRight')
        await press(0, 'Enter')
        await press(0, 'Enter')
        expect(onSizeChange).toHaveBeenLastCalledWith(['995px', 1])
      })

      it('does not subtract newly available space from a fixed neighbor on expansion', async () => {
        const { press, setWidth, onSizeChange } = setup([
          { defaultSize: '800px' },
          { defaultSize: 20, collapsible: true },
        ])
        await press(0, 'Enter')
        setWidth(1800)
        await press(0, 'Enter')
        expect(onSizeChange.mock.calls.at(-1)?.[0][0]).toBe('800px')
      })

      it('does not magnify residual weights when flexible panes are fully collapsed', async () => {
        const { press, onSizeChange } = setup([
          { defaultSize: '200px' },
          { defaultSize: 5 },
          { defaultSize: 1 },
        ])
        await press(0, 'End')
        expect(onSizeChange).toHaveBeenLastCalledWith(['1000px', 0, 0])
      })

      it('keeps the original fixed pane when a smaller container still fits it', async () => {
        const { press, setWidth, onSizeChange } = setup([
          { defaultSize: '200px' },
          { defaultSize: 60, collapsible: true },
        ])
        await press(0, 'Enter')
        setWidth(500)
        await press(0, 'Enter')
        expect(onSizeChange).toHaveBeenLastCalledWith(['200px', 60])
      })

      it('does not replace a resized pane with its default when no flexible space remains', async () => {
        const { press, setWidth, onSizeChange } = setup(
          [{ defaultSize: '200px' }, { defaultSize: 80, collapsible: true }],
          '700px',
        )
        await press(0, 'ArrowRight')
        await press(0, 'Enter')
        setWidth(900)
        await press(0, 'Enter')
        expect(onSizeChange).toHaveBeenLastCalledWith(['1000px', 0])
      })

      it('can collapse a flexible pane even when there is no free space', async () => {
        const { press, onSizeChange } = setup([
          { defaultSize: '1000px' },
          { defaultSize: 1, collapsible: true },
        ])
        await press(0, 'Enter')
        expect(onSizeChange).toHaveBeenLastCalledWith(['1000px', 0])
      })

      it('restores flexible proportions after a resize', async () => {
        const { press, setWidth, onSizeChange } = setup(
          [{ defaultSize: '30%', collapsible: true }, { defaultSize: '70%' }],
          '10px',
        )
        await press(0, 'Enter')
        setWidth(2000)
        await press(0, 'Enter')
        expect(onSizeChange).toHaveBeenLastCalledWith(['30%', '70%'])
      })

      it('reports collapse for re-encoded panes beyond the handle', async () => {
        const { press, dragTo, onCollapseChange, onSizeChange } = setup([
          { defaultSize: '1000px' },
          { defaultSize: 1 },
          { defaultSize: 1, collapsible: true },
        ])
        await dragTo(200)
        expect(onCollapseChange).toHaveBeenCalledWith(2, true)
        await press(1, 'Enter')
        expect(onSizeChange).toHaveBeenLastCalledWith(['900px', 9, 1])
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
