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
})
