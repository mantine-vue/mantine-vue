import { describe, expect, it, vi } from 'vitest'
import { h, ref } from 'vue'
import {
  fireEvent,
  getByRole,
  getByText,
  queryAllByText,
  render,
  tests,
  flush,
} from '@mantine-vue-tests/core'
import { render as renderInProvider } from '@mantine-vue-tests/core'
import { Slider } from './Slider'

const defaultProps = {
  marks: [{ value: 0, label: 'test-mark' }],
  labelAlwaysOn: true,
  labelTransitionProps: { duration: 0 },
  thumbLabel: 'test-label',
}

const slider = () => getByRole('slider')
const getInput = (container: Element) =>
  container.querySelector('input[type="hidden"]') as HTMLInputElement

const expectInputValue = (value: string, container: Element) =>
  expect(getInput(container).value).toBe(value)

/** Presses a key on the thumb. */
const press = async (key: string) => {
  await fireEvent.keyDown(slider(), { key })
  await fireEvent.dispatch(slider(), new KeyboardEvent('keyup', { key, bubbles: true }))
}

const pressArrow = (kind: 'right' | 'left') => press(kind === 'right' ? 'ArrowRight' : 'ArrowLeft')

describe('@mantine-vue/core/Slider', () => {
  tests.itSupportsSystemProps({
    component: Slider,
    props: defaultProps,
    varsResolver: true,
    displayName: 'Slider',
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

  it('provides name and value to hidden input', () => {
    const { container } = render(() => h(Slider, { name: 'test-input', modelValue: 50 }))
    expectInputValue('50', container)
    expect(getInput(container).getAttribute('name')).toBe('test-input')
  })

  it('can be controlled with right/left arrows', async () => {
    const spy = vi.fn()
    render(() => h(Slider, { modelValue: 50, step: 10, onChange: spy }))
    await pressArrow('right')
    expect(spy).toHaveBeenLastCalledWith(60)
    await pressArrow('left')
    expect(spy).toHaveBeenLastCalledWith(40)
  })

  it('should scale the value', async () => {
    const { container } = render(() =>
      h(Slider, { modelValue: 50, scale: (value: number) => value * 2 }),
    )
    await pressArrow('right')
    expectInputValue('100', container)
  })

  it('supports uncontrolled state', async () => {
    const { container } = render(() => h(Slider, { defaultValue: 50, step: 10 }))
    expectInputValue('50', container)
    await pressArrow('right')
    expectInputValue('60', container)
    await pressArrow('right')
    expectInputValue('70', container)
    await pressArrow('left')
    expectInputValue('60', container)
    await pressArrow('left')
    expectInputValue('50', container)
  })

  it('does not allow to set value greater than max', async () => {
    const { container } = render(() => h(Slider, { defaultValue: 115, step: 10, max: 120 }))
    expectInputValue('115', container)
    await pressArrow('right')
    expectInputValue('120', container)
  })

  it('does not allow to set value smaller than min', async () => {
    const { container } = render(() => h(Slider, { defaultValue: 50, step: 10, min: 45 }))
    expectInputValue('50', container)
    await pressArrow('left')
    expectInputValue('45', container)
  })

  it('shows label on hover', async () => {
    const { container } = render(() =>
      h(Slider, { label: 'test-label', labelTransitionProps: { duration: 0 } }),
    )
    const trackContainer = container.querySelector('.mantine-Slider-trackContainer')!
    expect(queryAllByText('test-label')).toHaveLength(0)
    await fireEvent.dispatch(trackContainer, new MouseEvent('mouseenter'))
    expect(getByText('test-label')).toBeTruthy()
    await fireEvent.dispatch(trackContainer, new MouseEvent('mouseleave'))
    expect(queryAllByText('test-label')).toHaveLength(0)
  })

  it('renders label with current value based on callback', async () => {
    render(() =>
      h(Slider, {
        defaultValue: 50,
        step: 10,
        label: (value: number) => `test-label-${value}`,
        labelTransitionProps: { duration: 0 },
        labelAlwaysOn: true,
      }),
    )
    expect(getByText('test-label-50')).toBeTruthy()
    await pressArrow('left')
    expect(getByText('test-label-40')).toBeTruthy()
    await pressArrow('right')
    await pressArrow('right')
    expect(getByText('test-label-60')).toBeTruthy()
  })

  it('does not set aria-valuetext when thumbValueText is not provided', () => {
    render(() => h(Slider, { modelValue: 50 }))
    expect(slider().hasAttribute('aria-valuetext')).toBe(false)
  })

  it('sets aria-valuetext from string or callback', async () => {
    const { rerender } = render(() => h(Slider, { modelValue: 50, thumbValueText: '$50' }))
    expect(slider().getAttribute('aria-valuetext')).toBe('$50')

    await rerender(() =>
      h(Slider, {
        modelValue: 50,
        scale: (value: number) => value * 10,
        thumbValueText: (value: number) => `$${value}`,
      }),
    )
    expect(slider().getAttribute('aria-valuetext')).toBe('$500')
  })

  it('clamps initial value based on min prop', () => {
    const { container } = render(() => h(Slider, { defaultValue: 60, min: 100 }))
    expectInputValue('100', container)
  })

  it('clamps initial value based on max prop', () => {
    const { container } = render(() => h(Slider, { defaultValue: 120, max: 100 }))
    expectInputValue('100', container)
  })

  it('sets data-orientation attribute on root element', async () => {
    const { container, rerender } = render(() =>
      h(Slider, { ...defaultProps, orientation: 'vertical' }),
    )
    const root = () => container.querySelector('.mantine-Slider-root')!
    expect(root().getAttribute('data-orientation')).toBe('vertical')

    await rerender(() => h(Slider, defaultProps))
    expect(root().getAttribute('data-orientation')).not.toBe('vertical')
  })

  it('will call onChange before onChangeEnd', async () => {
    const calls: string[] = []
    render(() =>
      h(Slider, {
        modelValue: 50,
        step: 10,
        onChange: () => calls.push('change'),
        onChangeEnd: () => calls.push('end'),
      }),
    )

    await pressArrow('right')
    expect(calls.indexOf('change')).toBeLessThan(calls.lastIndexOf('end'))

    calls.length = 0
    await pressArrow('left')
    expect(calls.indexOf('change')).toBeLessThan(calls.lastIndexOf('end'))
  })

  it('supports restrictToMarks prop', async () => {
    const spy = vi.fn()
    render(() =>
      h(Slider, {
        defaultValue: 50,
        marks: [{ value: 0 }, { value: 25 }, { value: 50 }, { value: 75 }, { value: 100 }],
        restrictToMarks: true,
        onChange: spy,
      }),
    )

    await pressArrow('right')
    expect(spy).toHaveBeenLastCalledWith(75)
    await pressArrow('right')
    expect(spy).toHaveBeenLastCalledWith(100)
    await pressArrow('left')
    expect(spy).toHaveBeenLastCalledWith(75)
    await pressArrow('left')
    expect(spy).toHaveBeenLastCalledWith(50)
  })

  it('domain prop restricts keyboard navigation', async () => {
    const { container } = render(() =>
      h(Slider, { defaultValue: 50, min: 0, max: 100, domain: [30, 70], step: 10 }),
    )
    expectInputValue('50', container)

    await pressArrow('left')
    expectInputValue('40', container)

    await pressArrow('left')
    expectInputValue('30', container)

    await pressArrow('left')
    expectInputValue('30', container)

    await pressArrow('right')
    await pressArrow('right')
    await pressArrow('right')
    expectInputValue('60', container)

    await pressArrow('right')
    expectInputValue('70', container)

    await pressArrow('right')
    expectInputValue('70', container)
  })

  it('keeps keyboard navigation within min and max when domain is wider', async () => {
    const { container } = render(() =>
      h(Slider, { defaultValue: 80, min: 10, max: 90, domain: [0, 100], step: 10 }),
    )

    await pressArrow('right')
    expectInputValue('90', container)

    await pressArrow('right')
    expectInputValue('90', container)

    await press('Home')
    expectInputValue('10', container)

    await pressArrow('left')
    expectInputValue('10', container)

    await press('End')
    expectInputValue('90', container)
  })

  it('renders marks with labels', () => {
    const { container } = render(() =>
      h(Slider, {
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
    expect(container.querySelectorAll('.mantine-Slider-mark')).toHaveLength(3)
  })

  it('renders marks without labels', () => {
    const { container } = render(() =>
      h(Slider, {
        marks: [{ value: 0 }, { value: 25 }, { value: 50 }, { value: 75 }, { value: 100 }],
      }),
    )
    expect(container.querySelectorAll('.mantine-Slider-mark')).toHaveLength(5)
  })

  it('renders thumbChildren inside thumb', () => {
    render(() =>
      h(Slider, {
        defaultValue: 50,
        thumbChildren: h('div', { 'data-testid': 'thumb-content' }, 'Custom'),
      }),
    )
    expect(slider().querySelector('[data-testid="thumb-content"]')).not.toBe(null)
    expect(getByText('Custom')).toBeTruthy()
  })

  it('passes thumbProps to the thumb element', () => {
    render(() =>
      h(Slider, {
        defaultValue: 40,
        thumbProps: {
          'aria-labelledby': 'volume-label',
          'aria-describedby': 'volume-help',
          id: 'volume-thumb',
          class: 'custom-thumb',
          style: { color: 'red' },
        },
      }),
    )

    const thumb = slider()
    expect(thumb.getAttribute('aria-labelledby')).toBe('volume-label')
    expect(thumb.getAttribute('aria-describedby')).toBe('volume-help')
    expect(thumb.getAttribute('id')).toBe('volume-thumb')
    expect(thumb.classList.contains('custom-thumb')).toBe(true)
    expect(thumb.classList.contains('mantine-Slider-thumb')).toBe(true)
    expect(thumb.style.color).toBe('red')
  })

  it('supports Home and End keys', async () => {
    const spy = vi.fn()
    render(() => h(Slider, { defaultValue: 50, min: 0, max: 100, onChange: spy }))

    await press('End')
    expect(spy).toHaveBeenLastCalledWith(100)

    await press('Home')
    expect(spy).toHaveBeenLastCalledWith(0)
  })

  it('automatically calculates precision based on step', async () => {
    const { container } = render(() => h(Slider, { defaultValue: 5, step: 0.1 }))
    await pressArrow('right')
    expectInputValue('5.1', container)

    await pressArrow('right')
    expectInputValue('5.2', container)
  })

  it('respects explicit precision prop', async () => {
    const first = render(() => h(Slider, { defaultValue: 5, step: 1, precision: 2 }))
    await pressArrow('right')
    expectInputValue('6', first.container)
    first.unmount()

    // The second case starts from a fresh mount.
    const second = render(() => h(Slider, { defaultValue: 5.12, step: 0.1, precision: 3 }))
    await pressArrow('right')
    expectInputValue('5.22', second.container)
  })

  it('sets aria-disabled when disabled', () => {
    render(() => h(Slider, { defaultValue: 50, disabled: true }))
    expect(slider().getAttribute('aria-disabled')).toBe('true')
  })

  it('sets aria-orientation', async () => {
    const { rerender } = render(() => h(Slider, { defaultValue: 50 }))
    expect(slider().getAttribute('aria-orientation')).toBe('horizontal')

    await rerender(() => h(Slider, { defaultValue: 50, orientation: 'vertical' }))
    expect(slider().getAttribute('aria-orientation')).toBe('vertical')
  })

  describe('Vue-specific behavior', () => {
    function render(
      component: any,
      props: Record<string, any>,
      slots: Record<string, (...args: any[]) => any> = {},
    ) {
      return renderInProvider(() => h(component, props, slots)).wrapper
    }

    it('renders marks, label, variables and hidden input', () => {
      const wrapper = render(Slider, {
        defaultValue: 25,
        name: 'volume',
        labelAlwaysOn: true,
        label: (value: number) => `${value}%`,
        marks: [
          { value: 0, label: 'Low' },
          { value: 50, label: 'Mid' },
          { value: 100, hidden: true },
        ],
        size: 'sm',
      })

      expect(wrapper.find('[role="slider"]').attributes('aria-valuenow')).toBe('25')
      expect(wrapper.findComponent({ name: 'SliderThumb' }).props('labelAlwaysOn')).toBe(true)
      expect(wrapper.findComponent({ name: 'SliderThumb' }).props('label')).toBe('25%')
      expect(wrapper.text()).toContain('25%')
      expect(wrapper.findAll('.mantine-Slider-mark')).toHaveLength(2)
      expect((wrapper.find('input[name="volume"]').element as HTMLInputElement).value).toBe('25')
      expect(wrapper.find('.mantine-Slider-root').attributes('style')).toContain(
        '--slider-size: var(--slider-size-sm)',
      )
    })
    it('supports scoped label slots without overriding an explicit label prop', () => {
      const slotted = render(
        Slider,
        { defaultValue: 25, labelAlwaysOn: true },
        { label: ({ value }: any) => `Slot ${value}` },
      )
      expect(slotted.text()).toContain('Slot 25')

      const withProp = render(
        Slider,
        { defaultValue: 25, labelAlwaysOn: true, label: (value: number) => `Prop ${value}` },
        { label: ({ value }: any) => `Slot ${value}` },
      )
      expect(withProp.text()).toContain('Prop 25')
      expect(withProp.text()).not.toContain('Slot 25')
    })
    it('snaps keyboard changes to marks and supports vertical orientation', async () => {
      const wrapper = render(Slider, {
        defaultValue: 20,
        restrictToMarks: true,
        marks: [{ value: 20 }, { value: 45 }, { value: 80 }],
        orientation: 'vertical',
      })
      await wrapper.find('[role="slider"]').trigger('keydown', { key: 'ArrowUp' })
      expect(wrapper.find('[role="slider"]').attributes('aria-valuenow')).toBe('45')
      expect(wrapper.find('.mantine-Slider-root').attributes('data-orientation')).toBe('vertical')
      expect(wrapper.find('[role="slider"]').attributes('aria-orientation')).toBe('vertical')
    })
  })

  describe('Vue-specific behavior (v-model)', () => {
    it('supports v-model in both directions', async () => {
      const value = ref<number>(20)
      const { container } = render(() =>
        h(Slider, {
          modelValue: value.value,
          'onUpdate:modelValue': (next: number) => (value.value = next),
        }),
      )
      const slider = container.querySelector('[role="slider"]')!

      await fireEvent.keyDown(slider, { key: 'ArrowRight' })
      expect(value.value).toBe(21)

      value.value = 50
      await flush()
      expect(slider.getAttribute('aria-valuenow')).toBe('50')
    })
  })

  it.each([
    [0, 1.05, 0.1, 1, 'ArrowRight', 1.05],
    [0.04, 1, 0.1, 0.14, 'ArrowLeft', 0.04],
    [0.25, 10.25, 0.5, 0.25, 'ArrowRight', 0.75],
    [1.5, 5.5, 1, 1.5, 'ArrowRight', 2.5],
    [1e-7, 1, 1e-5, 0.0000101, 'ArrowLeft', 1e-7],
  ] as const)(
    'preserves precision for bounds %s to %s and step %s',
    async (min, max, step, value, key, expected) => {
      const spy = vi.fn()
      render(() => h(Slider, { min, max, step, defaultValue: value, onChange: spy }))
      await press(key)
      expect(spy).toHaveBeenLastCalledWith(expected)
    },
  )

  it('keeps pointer steps inside a fractional domain', async () => {
    const onChange = vi.fn()
    const { container } = render(() => h(Slider, { domain: [0.04, 1], step: 0.1, onChange }))
    const track = container.querySelector('.mantine-Slider-trackContainer')!
    vi.spyOn(track, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 10))
    await fireEvent.mouseDown(track, { clientX: 100, clientY: 5 })
    await vi.waitFor(() => expect(onChange).toHaveBeenLastCalledWith(1))
    document.dispatchEvent(new MouseEvent('mouseup'))
  })
})
