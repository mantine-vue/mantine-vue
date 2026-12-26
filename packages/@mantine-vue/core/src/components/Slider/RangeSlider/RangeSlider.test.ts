import { describe, expect, it, vi } from 'vitest'
import { h, ref } from 'vue'
import {
  fireEvent,
  getAllByRole,
  getByLabelText,
  getByText,
  render,
  tests,
  waitFor,
  flush,
} from '@mantine-vue-tests/core'
import { render as renderInProvider } from '@mantine-vue-tests/core'
import { DirectionProvider } from '../../../core'
import { RangeSlider } from './RangeSlider'

const defaultProps = {
  marks: [{ value: 0, label: 'test-mark' }],
  labelAlwaysOn: true,
  labelTransitionProps: { duration: 0 },
  thumbFromLabel: 'test-label-from',
  thumbToLabel: 'test-label-to',
}

const getInput = (container: Element, index: 0 | 1) =>
  container.querySelectorAll<HTMLInputElement>('input[type="hidden"]')[index]

const expectInputValue = (value: string, container: Element, index: 0 | 1) =>
  expect(getInput(container, index).value).toBe(value)

const getSliders = () => getAllByRole('slider')

/** Focuses a thumb; `press` sends keys to it. */
let focused: HTMLElement | null = null
const focusThumb = (index: 0 | 1) => {
  focused = getSliders()[index]
  focused.focus()
}

/** Presses a key on the focused thumb. */
const press = async (key: string) => {
  const target = (document.activeElement as HTMLElement | null) ?? focused!
  await fireEvent.keyDown(target, { key })
  await fireEvent.dispatch(target, new KeyboardEvent('keyup', { key, bubbles: true }))
}

describe('@mantine-vue/core/RangeSlider', () => {
  tests.itSupportsSystemProps({
    component: RangeSlider,
    props: defaultProps,
    varsResolver: true,
    displayName: 'RangeSlider',
    stylesApiName: 'RangeSlider',
    stylesApiSelectors: [
      'root',
      'bar',
      'label',
      'mark',
      'markLabel',
      'markWrapper',
      'thumb',
      'track',
      'trackContainer',
    ],
  })

  it('sets data-orientation attribute on root element', async () => {
    const { container, rerender } = render(() =>
      h(RangeSlider, { ...defaultProps, orientation: 'vertical' }),
    )
    const root = () => container.querySelector('.mantine-RangeSlider-root')!
    expect(root().getAttribute('data-orientation')).toBe('vertical')

    await rerender(() => h(RangeSlider, defaultProps))
    expect(root().getAttribute('data-orientation')).not.toBe('vertical')
  })

  it('provides name and value to hidden inputs', () => {
    const { container } = render(() => h(RangeSlider, { name: 'test-input', modelValue: [10, 20] }))
    expectInputValue('10', container, 0)
    expectInputValue('20', container, 1)
    expect(getInput(container, 0).getAttribute('name')).toBe('test-input_from')
    expect(getInput(container, 1).getAttribute('name')).toBe('test-input_to')
  })

  it('enforces minRange constraint during keyboard interaction', async () => {
    const props = { defaultValue: [10, 50], minRange: 20, pushOnOverlap: false, step: 10 }
    const first = render(() => h(RangeSlider, props))
    expectInputValue('10', first.container, 0)
    expectInputValue('50', first.container, 1)

    focusThumb(0)
    await press('ArrowRight')
    expectInputValue('20', first.container, 0)

    await press('ArrowRight')
    expectInputValue('30', first.container, 0)

    await press('ArrowRight')
    expectInputValue('30', first.container, 0)
    first.unmount()

    // The second part starts from a fresh mount.
    const { container } = render(() => h(RangeSlider, props))
    focusThumb(1)
    await press('ArrowLeft')
    expectInputValue('40', container, 1)

    await press('ArrowLeft')
    expectInputValue('30', container, 1)

    await press('ArrowLeft')
    expectInputValue('30', container, 1)
  })

  it('enforces maxRange constraint during keyboard interaction', async () => {
    const { container } = render(() =>
      h(RangeSlider, { defaultValue: [30, 60], maxRange: 40, pushOnOverlap: true, step: 10 }),
    )
    expectInputValue('30', container, 0)
    expectInputValue('60', container, 1)

    focusThumb(0)
    await press('ArrowLeft')
    expectInputValue('20', container, 0)
    expectInputValue('60', container, 1)

    await press('ArrowLeft')
    expectInputValue('10', container, 0)
    expectInputValue('50', container, 1)
  })

  it('pushes overlapping thumb when pushOnOverlap is true', async () => {
    const { container } = render(() =>
      h(RangeSlider, { defaultValue: [30, 50], pushOnOverlap: true, step: 10 }),
    )
    expectInputValue('30', container, 0)
    expectInputValue('50', container, 1)

    focusThumb(0)
    await press('ArrowRight')
    expectInputValue('40', container, 0)
    expectInputValue('50', container, 1)

    await press('ArrowRight')
    expectInputValue('50', container, 0)
    expectInputValue('60', container, 1)
  })

  it('prevents overlap when pushOnOverlap is false', async () => {
    const { container } = render(() =>
      h(RangeSlider, { defaultValue: [30, 50], pushOnOverlap: false, minRange: 10, step: 10 }),
    )
    expectInputValue('30', container, 0)
    expectInputValue('50', container, 1)

    focusThumb(0)
    await press('ArrowRight')
    expectInputValue('40', container, 0)

    await press('ArrowRight')
    expectInputValue('40', container, 0)
    expectInputValue('50', container, 1)
  })

  it('restricts movement to marks when restrictToMarks is true', async () => {
    const { container } = render(() =>
      h(RangeSlider, {
        defaultValue: [25, 75],
        marks: [{ value: 0 }, { value: 25 }, { value: 50 }, { value: 75 }, { value: 100 }],
        restrictToMarks: true,
      }),
    )
    expectInputValue('25', container, 0)
    expectInputValue('75', container, 1)

    focusThumb(0)
    await press('ArrowLeft')
    expectInputValue('0', container, 0)

    await press('ArrowRight')
    expectInputValue('25', container, 0)

    focusThumb(1)
    await press('ArrowRight')
    expectInputValue('100', container, 1)

    await press('ArrowLeft')
    expectInputValue('75', container, 1)
  })

  it('domain prop restricts keyboard navigation', async () => {
    const { container } = render(() =>
      h(RangeSlider, { defaultValue: [40, 60], min: 0, max: 100, domain: [30, 70], step: 10 }),
    )
    expectInputValue('40', container, 0)
    expectInputValue('60', container, 1)

    focusThumb(0)
    await press('ArrowLeft')
    expectInputValue('30', container, 0)

    await press('ArrowLeft')
    expectInputValue('30', container, 0)

    focusThumb(1)
    await press('ArrowRight')
    expectInputValue('70', container, 1)

    await press('ArrowRight')
    expectInputValue('70', container, 1)
  })

  it('does not push the other thumb outside of domain', async () => {
    const { container } = render(() =>
      h(RangeSlider, {
        defaultValue: [50, 60],
        domain: [30, 70],
        minRange: 10,
        step: 10,
        pushOnOverlap: true,
      }),
    )

    focusThumb(0)
    await press('ArrowRight')
    expectInputValue('60', container, 0)
    expectInputValue('70', container, 1)

    await press('ArrowRight')
    expectInputValue('60', container, 0)
    expectInputValue('70', container, 1)

    focusThumb(1)
    await press('ArrowLeft')
    await press('ArrowLeft')
    await press('ArrowLeft')
    await press('ArrowLeft')
    expectInputValue('30', container, 0)
    expectInputValue('40', container, 1)
  })

  it('does not push the other thumb outside of min and max when domain is wider', async () => {
    const { container } = render(() =>
      h(RangeSlider, {
        defaultValue: [70, 80],
        min: 10,
        max: 90,
        domain: [0, 100],
        minRange: 10,
        step: 10,
        pushOnOverlap: true,
      }),
    )

    focusThumb(0)
    await press('ArrowRight')
    await press('ArrowRight')
    expectInputValue('80', container, 0)
    expectInputValue('90', container, 1)
  })

  it.each<[number, [number, number]]>([
    [0, [20, 30]],
    [100, [70, 80]],
  ])('keeps pushed values within min and max when clicking at %s', async (clientX, expected) => {
    const onChange = vi.fn()
    const { container } = render(() =>
      h(RangeSlider, {
        defaultValue: [50, 60],
        min: 20,
        max: 80,
        domain: [0, 100],
        minRange: 10,
        maxRange: 10,
        step: 10,
        pushOnOverlap: true,
        onChange,
      }),
    )
    const track = container.querySelector('.mantine-RangeSlider-trackContainer')!
    vi.spyOn(track, 'getBoundingClientRect').mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 100,
      bottom: 10,
      width: 100,
      height: 10,
      toJSON: () => ({}),
    })

    await fireEvent.dispatch(
      track,
      new MouseEvent('mousedown', { bubbles: true, clientX, clientY: 5 }),
    )
    await waitFor(() => expect(onChange).toHaveBeenCalled())
    await fireEvent.dispatch(document, new MouseEvent('mouseup', { bubbles: true }))

    expect(onChange).toHaveBeenLastCalledWith(expected)
    expectInputValue(String(expected[0]), container, 0)
    expectInputValue(String(expected[1]), container, 1)
  })

  it('renders marks with labels', () => {
    render(() =>
      h(RangeSlider, {
        defaultValue: [20, 80],
        marks: [
          { value: 0, label: 'Start' },
          { value: 50, label: 'Middle' },
          { value: 100, label: 'End' },
        ],
      }),
    )
    expect(getByText('Start')).toBeTruthy()
    expect(getByText('Middle')).toBeTruthy()
    expect(getByText('End')).toBeTruthy()
  })

  it('sets aria-disabled when disabled', () => {
    render(() => h(RangeSlider, { defaultValue: [20, 80], disabled: true }))
    const sliders = getSliders()
    expect(sliders[0].getAttribute('aria-disabled')).toBe('true')
    expect(sliders[1].getAttribute('aria-disabled')).toBe('true')
  })

  it('sets aria-orientation', async () => {
    const { rerender } = render(() => h(RangeSlider, { defaultValue: [20, 80] }))
    let sliders = getSliders()
    expect(sliders[0].getAttribute('aria-orientation')).toBe('horizontal')
    expect(sliders[1].getAttribute('aria-orientation')).toBe('horizontal')

    await rerender(() => h(RangeSlider, { defaultValue: [20, 80], orientation: 'vertical' }))
    sliders = getSliders()
    expect(sliders[0].getAttribute('aria-orientation')).toBe('vertical')
    expect(sliders[1].getAttribute('aria-orientation')).toBe('vertical')
  })

  it('has correct aria-labels for thumbs', () => {
    render(() =>
      h(RangeSlider, {
        defaultValue: [20, 80],
        thumbFromLabel: 'From slider',
        thumbToLabel: 'To slider',
      }),
    )
    expect(getByLabelText('From slider')).toBeTruthy()
    expect(getByLabelText('To slider')).toBeTruthy()
  })

  it('does not set aria-valuetext when thumbValueText is not provided', () => {
    render(() => h(RangeSlider, { defaultValue: [20, 80] }))
    const sliders = getSliders()
    expect(sliders[0].hasAttribute('aria-valuetext')).toBe(false)
    expect(sliders[1].hasAttribute('aria-valuetext')).toBe(false)
  })

  it('sets aria-valuetext for both thumbs from a string', () => {
    render(() => h(RangeSlider, { defaultValue: [20, 80], thumbValueText: 'custom' }))
    const sliders = getSliders()
    expect(sliders[0].getAttribute('aria-valuetext')).toBe('custom')
    expect(sliders[1].getAttribute('aria-valuetext')).toBe('custom')
  })

  it('sets aria-valuetext for both thumbs from callback', () => {
    render(() =>
      h(RangeSlider, {
        defaultValue: [20, 80],
        scale: (value: number) => value * 10,
        thumbValueText: (value: number) => `${value}%`,
      }),
    )

    const sliders = getSliders()
    expect(sliders[0].getAttribute('aria-valuetext')).toBe('200%')
    expect(sliders[1].getAttribute('aria-valuetext')).toBe('800%')
  })

  it('passes thumbProps to each thumb element', () => {
    render(() =>
      h(RangeSlider, {
        defaultValue: [20, 80],
        thumbProps: (index: number) => ({
          'aria-describedby': `help-${index}`,
          id: `thumb-${index}`,
        }),
      }),
    )

    const sliders = getSliders()
    expect(sliders[0].getAttribute('aria-describedby')).toBe('help-0')
    expect(sliders[0].getAttribute('id')).toBe('thumb-0')
    expect(sliders[1].getAttribute('aria-describedby')).toBe('help-1')
    expect(sliders[1].getAttribute('id')).toBe('thumb-1')
  })

  describe('Vue-specific behavior', () => {
    function render(
      component: any,
      props: Record<string, any>,
      slots: Record<string, (...args: any[]) => any> = {},
    ) {
      return renderInProvider(() => h(component, props, slots)).wrapper
    }

    it('renders two accessible thumbs and hidden inputs', () => {
      const wrapper = render(RangeSlider, {
        defaultValue: [20, 70],
        name: 'price',
        thumbLabel: ['Minimum', 'Maximum'],
      })
      const thumbs = wrapper.findAll('[role="slider"]')
      expect(thumbs).toHaveLength(2)
      expect(thumbs[0].attributes('aria-label')).toBe('Minimum')
      expect(thumbs[1].attributes('aria-valuenow')).toBe('70')
      expect((wrapper.find('input[name="price_from"]').element as HTMLInputElement).value).toBe(
        '20',
      )
      expect((wrapper.find('input[name="price_to"]').element as HTMLInputElement).value).toBe('70')
    })
  })

  describe('Vue-specific behavior (v-model)', () => {
    it('supports v-model in both directions', async () => {
      const value = ref<[number, number]>([20, 80])
      const { container } = render(() =>
        h(RangeSlider, {
          modelValue: value.value,
          'onUpdate:modelValue': (next: [number, number]) => (value.value = next),
        }),
      )
      const thumbs = container.querySelectorAll('[role="slider"]')

      await fireEvent.keyDown(thumbs[0], { key: 'ArrowRight' })
      expect(value.value).toEqual([21, 80])

      value.value = [30, 70]
      await flush()
      expect(thumbs[1].getAttribute('aria-valuenow')).toBe('70')
    })
  })

  it.each([
    { thumb: 0, key: 'PageUp', from: 70, to: 90, max: 100, expected: [90, 100] },
    { thumb: 1, key: 'PageDown', from: 10, to: 30, max: 100, expected: [0, 10] },
    { thumb: 0, key: 'ArrowRight', from: 0, to: 5, max: 5, expected: [0, 5] },
    { thumb: 1, key: 'ArrowLeft', from: 0, to: 5, max: 5, expected: [0, 5] },
  ])(
    'keeps both thumbs within bounds when pushing with $key',
    async ({ thumb, key, from, to, max, expected }) => {
      const onChangeEnd = vi.fn()
      render(() =>
        h(RangeSlider, { defaultValue: [from, to], max, largeStep: 25, onChangeEnd } as any),
      )
      focusThumb(thumb as 0 | 1)
      await press(key)
      expect(onChangeEnd).toHaveBeenLastCalledWith(expected)
    },
  )

  it.each([
    { precision: undefined, expected: 99.6 },
    { precision: 0, expected: 99 },
  ])(
    'maintains a fractional minRange at the end with precision=$precision',
    async ({ precision, expected }) => {
      const onChange = vi.fn()
      render(() => h(RangeSlider, { defaultValue: [99, 100], minRange: 0.4, precision, onChange }))
      focusThumb(0)
      await press('ArrowRight')
      expect(onChange).toHaveBeenLastCalledWith([expected, 100])
    },
  )

  it.each([
    [0.04, 0.1, 0.14],
    [1e-7, 1e-5, 0.0000101],
  ])(
    'preserves precision when moving both thumbs to domain boundaries starting at %s',
    async (min, step, first) => {
      const onChange = vi.fn()
      render(() =>
        h(RangeSlider, {
          domain: [min, 1.05],
          step,
          minRange: 0,
          defaultValue: [first, 1.05 - step],
          onChange,
        }),
      )
      focusThumb(0)
      await press('ArrowLeft')
      focusThumb(1)
      await press('ArrowRight')
      expect(onChange).toHaveBeenLastCalledWith([min, 1.05])
    },
  )

  it('allows a step exactly to maxRange with a fractional upper bound', async () => {
    const onChange = vi.fn()
    render(() =>
      h(RangeSlider, {
        max: 4 / 3,
        defaultValue: [0, 1.1],
        step: 0.1,
        minRange: 0,
        maxRange: 1.2,
        pushOnOverlap: false,
        onChange,
      }),
    )
    focusThumb(1)
    await press('ArrowRight')
    expect(onChange).toHaveBeenLastCalledWith([0, 1.2])
  })

  it.each<['horizontal' | 'vertical', 'ltr' | 'rtl', Record<string, any>, number, number[]]>([
    ['horizontal', 'ltr', { defaultValue: [20, 40], min: 10, max: 90 }, 28, [28, 40]],
    ['vertical', 'rtl', { defaultValue: [20, 40], min: 10, max: 90 }, 72, [28, 40]],
    ['horizontal', 'rtl', { defaultValue: [20, 60], min: 10, max: 70 }, 45, [20, 55]],
    ['horizontal', 'rtl', { defaultValue: [0, 0], minRange: 0, pushOnOverlap: false }, 60, [0, 40]],
  ])(
    'moves the nearest thumb on a %s track in %s with %j',
    async (orientation, dir, props, position, expected) => {
      const onChange = vi.fn()
      const { container } = render(() =>
        h(DirectionProvider, { initialDirection: dir, detectDirection: false }, () =>
          h(RangeSlider, { ...props, domain: [0, 100], orientation, onChange }),
        ),
      )
      const track = container.querySelector('.mantine-RangeSlider-trackContainer')!
      vi.spyOn(track, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 100))

      await fireEvent.mouseDown(track, { clientX: position, clientY: position })
      await waitFor(() => expect(onChange).toHaveBeenCalled())
      document.dispatchEvent(new MouseEvent('mouseup'))
      expect(onChange).toHaveBeenLastCalledWith(expected)
    },
  )

  it('selects the upper thumb before snapping an RTL drag to the step', async () => {
    const onChange = vi.fn()
    const { container } = render(() =>
      h(DirectionProvider, { initialDirection: 'rtl', detectDirection: false }, () =>
        h(RangeSlider, {
          defaultValue: [0, 0],
          minRange: 0,
          pushOnOverlap: false,
          step: 10,
          onChange,
        }),
      ),
    )
    const track = container.querySelector('.mantine-RangeSlider-trackContainer')!
    vi.spyOn(track, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 0, 500, 10))

    await fireEvent.mouseDown(track, { clientX: 490, clientY: 5 })
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: 310, clientY: 5 }))
    await waitFor(() => expect(onChange).toHaveBeenLastCalledWith([0, 40]))
    document.dispatchEvent(new MouseEvent('mouseup'))
  })

  it('mirrors horizontal arrow keys in RTL', async () => {
    const onChange = vi.fn()
    render(() =>
      h(DirectionProvider, { initialDirection: 'rtl', detectDirection: false }, () =>
        h(RangeSlider, { defaultValue: [20, 60], onChange }),
      ),
    )
    focusThumb(0)
    await press('ArrowLeft')
    expect(onChange).toHaveBeenLastCalledWith([21, 60])
    await press('ArrowRight')
    expect(onChange).toHaveBeenLastCalledWith([20, 60])
  })
})
