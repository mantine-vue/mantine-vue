import { describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { normalizeRadialValue } from '@mantine-vue/hooks'
import { getByRole, render, tests, fireEvent, flush } from '@mantine-vue-tests/core'
import { AngleSlider } from './index'

const defaultProps = {
  withLabel: true,
  marks: [{ value: 0, label: 'test-mark' }],
}

function withProvider(
  component: any,
  props: Record<string, any> = {},
  slots?: Record<string, any>,
) {
  return render(() => h(component, props, slots)).wrapper
}

function mockRect(element: HTMLElement) {
  element.getBoundingClientRect = () =>
    ({ left: 0, top: 0, width: 200, height: 200, right: 200, bottom: 200, x: 0, y: 0 }) as DOMRect
}

function pointAt(degree: number) {
  const radians = (degree * Math.PI) / 180
  return { clientX: 100 + 90 * Math.sin(radians), clientY: 100 - 90 * Math.cos(radians) }
}

describe('@mantine-vue/core/AngleSlider', () => {
  tests.itSupportsSystemProps({
    component: AngleSlider,
    props: defaultProps,
    varsResolver: true,
    // `size` is a number; the shared check passes strings, which Vue rejects at runtime
    size: false,
    displayName: 'AngleSlider',
    stylesApiSelectors: ['root', 'thumb', 'label', 'mark', 'marks'],
  })

  it('renders hidden input with correct name', () => {
    const { container } = render(() =>
      h(AngleSlider, { ...defaultProps, modelValue: 120, name: 'test-name' }),
    )
    const input = container.querySelector<HTMLInputElement>('input[type="hidden"]')!
    expect(input.getAttribute('name')).toBe('test-name')
    expect(input.value).toBe('120')
  })

  it('rounds pointer value to the nearest step', async () => {
    const onChange = vi.fn()
    const { container } = render(() => h(AngleSlider, { step: 15, onChange }))
    const root = container.querySelector<HTMLElement>('.mantine-AngleSlider-root')!
    mockRect(root)

    await fireEvent.mouseDown(root, pointAt(20))
    await fireEvent.mouseUp(document, pointAt(20))
    expect(onChange).toHaveBeenLastCalledWith(15)
  })

  it('wraps keyboard values for steps that do not divide 360', async () => {
    const onChange = vi.fn()
    const value = ref(357)
    render(() =>
      h(AngleSlider, {
        modelValue: value.value,
        step: 7,
        onChange,
      }),
    )
    const slider = getByRole('slider')

    await fireEvent.keyDown(slider, { key: 'ArrowRight' })
    expect(onChange).toHaveBeenLastCalledWith(0)

    value.value = 0
    await nextTick()
    await fireEvent.keyDown(slider, { key: 'ArrowLeft' })
    expect(onChange).toHaveBeenLastCalledWith(357)
  })

  it('sets aria-disabled when disabled', () => {
    render(() => h(AngleSlider, { ...defaultProps, disabled: true }))
    expect(getByRole('slider').getAttribute('aria-disabled')).toBe('true')
  })

  it('normalizes radial values by step', () => {
    expect(normalizeRadialValue(359, 1)).toBe(359)
    expect(normalizeRadialValue(360, 1)).toBe(0)
    expect(normalizeRadialValue(11, 10)).toBe(10)
    expect(normalizeRadialValue(16, 10)).toBe(20)
  })

  it('renders label, thumb and hidden input', () => {
    const wrapper = withProvider(AngleSlider, {
      defaultValue: 45,
      name: 'angle',
      size: 80,
      thumbSize: 16,
      formatLabel: (value: number) => `${value}deg`,
    })

    expect(wrapper.find('.mantine-AngleSlider-label').text()).toBe('45deg')
    expect(wrapper.find('[role="slider"]').attributes('aria-valuenow')).toBe('45')
    expect(wrapper.find('[role="slider"]').attributes('style')).toContain('rotate(45deg)')
    expect((wrapper.find('input[type="hidden"]').element as HTMLInputElement).value).toBe('45')
    expect(wrapper.find('.mantine-AngleSlider-root').attributes('style')).toContain(
      '--slider-size: calc(5rem * var(--mantine-scale))',
    )
  })

  it('supports keyboard updates and onChangeEnd', async () => {
    const onChange = vi.fn()
    const onChangeEnd = vi.fn()
    const wrapper = withProvider(AngleSlider, {
      defaultValue: 0,
      step: 15,
      onChange,
      onChangeEnd,
    })
    const thumb = wrapper.find('[role="slider"]')

    await thumb.trigger('keydown', { key: 'ArrowRight' })
    await nextTick()

    expect(onChange).toHaveBeenLastCalledWith(15)
    expect(onChangeEnd).toHaveBeenLastCalledWith(15)
    expect(thumb.attributes('aria-valuenow')).toBe('15')
  })

  it('restricts keyboard values to marks', async () => {
    const onChange = vi.fn()
    const wrapper = withProvider(AngleSlider, {
      defaultValue: 0,
      step: 20,
      restrictToMarks: true,
      marks: [
        { value: 0, label: '0' },
        { value: 90, label: '90' },
        { value: 180, label: '180' },
      ],
      onChange,
    })

    await wrapper.find('[role="slider"]').trigger('keydown', { key: 'ArrowRight' })
    await nextTick()

    expect(onChange).toHaveBeenLastCalledWith(90)
    expect(wrapper.findAll('.mantine-AngleSlider-mark')).toHaveLength(3)
  })

  it('does not render label when withLabel is false', () => {
    const wrapper = withProvider(AngleSlider, { defaultValue: 20, withLabel: false })

    expect(wrapper.find('.mantine-AngleSlider-label').exists()).toBe(false)
  })

  describe('Vue-specific behavior (v-model)', () => {
    it('supports v-model in both directions', async () => {
      const value = ref<number>(45)
      const { container } = render(() =>
        h(AngleSlider, {
          modelValue: value.value,
          'onUpdate:modelValue': (next: number) => (value.value = next),
        }),
      )
      const slider = container.querySelector('[role="slider"]')!

      await fireEvent.keyDown(slider, { key: 'ArrowRight' })
      expect(value.value).toBe(46)

      value.value = 90
      await flush()
      expect(slider.getAttribute('aria-valuenow')).toBe('90')
    })
  })

  describe('keyboard', () => {
    const restrictedProps = {
      marks: [{ value: 0 }, { value: 90 }, { value: 180 }],
      restrictToMarks: true,
    }

    function setup(props: Record<string, any>) {
      const onChange = vi.fn()
      const onChangeEnd = vi.fn()
      render(() => h(AngleSlider, { ...props, onChange, onChangeEnd }))
      return { slider: getByRole('slider'), onChange, onChangeEnd }
    }

    it.each(['Tab', 'Shift', 'a'])('does not change value on %s key', async (key) => {
      for (const props of [{}, restrictedProps]) {
        const { slider, onChange, onChangeEnd } = setup({ ...props, defaultValue: 50 })
        await fireEvent.keyDown(slider, { key })
        expect(slider.getAttribute('aria-valuenow')).toBe('50')
        expect(onChange).not.toHaveBeenCalled()
        expect(onChangeEnd).not.toHaveBeenCalled()
        document.body.innerHTML = ''
      }
    })

    it.each(['Home', 'End'])('prevents default behavior of %s key', (key) => {
      const { slider } = setup({ defaultValue: 50 })
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
      slider.dispatchEvent(event)
      expect(event.defaultPrevented).toBe(true)
    })

    it.each([
      ['ArrowRight', 50, 60, {}],
      ['ArrowLeft', 0, 350, {}],
      ['Home', 50, 0, {}],
      ['End', 50, 359, {}],
      ['ArrowRight', 90, 180, restrictedProps],
      ['ArrowLeft', 0, 180, restrictedProps],
      ['Home', 90, 0, restrictedProps],
      ['End', 90, 180, restrictedProps],
    ])('%s changes value from %i to %i', async (key, defaultValue, expected, props) => {
      const { slider, onChange, onChangeEnd } = setup({ ...props, step: 10, defaultValue })
      await fireEvent.keyDown(slider, { key })
      expect(slider.getAttribute('aria-valuenow')).toBe(`${expected}`)
      expect(onChange.mock.calls).toEqual([[expected]])
      expect(onChangeEnd.mock.calls).toEqual([[expected]])
    })
  })
})
