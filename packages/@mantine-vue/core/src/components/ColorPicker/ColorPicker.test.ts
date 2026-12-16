import { describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { render as renderUi, tests, userEvent, flush } from '@mantine-vue-tests/core'
import { ColorPicker } from './index'

const defaultProps = {
  format: 'rgba',
  swatches: ['#fff'],
}

function render(component: any, props: Record<string, any>) {
  return renderUi(() => h(component, props)).wrapper
}

describe('@mantine-vue/core/ColorPicker', () => {
  tests.itSupportsSystemProps({
    component: ColorPicker,
    props: defaultProps,
    varsResolver: true,
    displayName: 'ColorPicker',
    stylesApiSelectors: [
      'wrapper',
      'preview',
      'body',
      'sliders',
      'swatches',
      'swatch',
      'saturation',
      'saturationOverlay',
      'slider',
      'thumb',
    ],
  })

  it('renders swatches based on swatches prop', async () => {
    const { container, rerender } = renderUi(() => h(ColorPicker, { swatches: ['#fff'] }))
    expect(container.querySelector('.mantine-ColorPicker-swatches')).not.toBeNull()

    await rerender(() => h(ColorPicker))
    expect(container.querySelector('.mantine-ColorPicker-swatches')).toBeNull()
  })

  it('renders AlphaSlider based on format prop', async () => {
    const { container, rerender } = renderUi(() => h(ColorPicker, { format: 'rgba' }))
    expect(container.querySelector('[data-alpha]')).not.toBeNull()

    await rerender(() => h(ColorPicker, { format: 'hex' }))
    expect(container.querySelector('[data-alpha]')).toBeNull()
  })

  it('renders picker based on withPicker prop', async () => {
    const { container, rerender } = renderUi(() => h(ColorPicker, { withPicker: true }))
    expect(container.querySelector('.mantine-ColorPicker-saturation')).not.toBeNull()

    await rerender(() => h(ColorPicker, { withPicker: false }))
    expect(container.querySelector('.mantine-ColorPicker-saturation')).toBeNull()
  })

  it('calls onChangeEnd when swatch is clicked', async () => {
    const spy = vi.fn()
    const { container } = renderUi(() =>
      h(ColorPicker, { onChangeEnd: spy, format: 'hex', swatches: ['#ffffff', '#000000'] }),
    )
    await userEvent.click(container.querySelectorAll('.mantine-ColorSwatch-root')[0])
    expect(spy).toHaveBeenCalledWith('#ffffff')
  })

  it('calls onColorSwatchClick when swatch is clicked', async () => {
    const spy = vi.fn()
    const { container } = renderUi(() =>
      h(ColorPicker, { onColorSwatchClick: spy, format: 'hex', swatches: ['#ffffff', '#000000'] }),
    )
    await userEvent.click(container.querySelectorAll('.mantine-ColorSwatch-root')[0])
    expect(spy).toHaveBeenCalledWith('#ffffff')
  })

  it('renders hidden input with given name and value', () => {
    const { container } = renderUi(() =>
      h(ColorPicker, { name: 'color', modelValue: '#ff0000', format: 'hex', withPicker: false }),
    )
    const input = container.querySelector('input[name="color"]') as HTMLInputElement
    expect(input).not.toBeNull()
    expect(input.value).toBe('#ff0000')
  })

  it('renders saturation, hue, alpha, preview and hidden input', () => {
    const wrapper = render(ColorPicker, {
      defaultValue: '#ff000080',
      format: 'hexa',
      name: 'color',
      saturationLabel: 'Saturation',
      hueLabel: 'Hue',
      alphaLabel: 'Alpha',
    })

    expect(wrapper.findAll('[role="slider"]')).toHaveLength(3)
    expect(wrapper.find('[aria-label="Saturation"]').exists()).toBe(true)
    expect(wrapper.find('[aria-label="Hue"]').exists()).toBe(true)
    expect(wrapper.find('[aria-label="Alpha"]').exists()).toBe(true)
    expect(wrapper.find('.mantine-ColorPicker-preview').exists()).toBe(true)
    expect((wrapper.find('input[name="color"]').element as HTMLInputElement).value).toBe(
      '#ff000080',
    )
  })

  it('supports swatch-only mode and emits converted values', async () => {
    const onChange = vi.fn()
    const onChangeEnd = vi.fn()
    const onColorSwatchClick = vi.fn()
    const wrapper = render(ColorPicker, {
      format: 'rgb',
      withPicker: false,
      swatches: ['#ff0000', '#00ff00'],
      onChange,
      onChangeEnd,
      onColorSwatchClick,
    })

    expect(wrapper.find('[role="slider"]').exists()).toBe(false)
    await wrapper.find('[aria-label="#00ff00"]').trigger('click')
    await nextTick()

    expect(onChange).toHaveBeenLastCalledWith('rgb(0, 255, 0)')
    expect(onChangeEnd).toHaveBeenLastCalledWith('rgb(0, 255, 0)')
    expect(onColorSwatchClick).toHaveBeenLastCalledWith('rgb(0, 255, 0)')
  })

  it('updates through saturation keyboard controls', async () => {
    const onChange = vi.fn()
    const onChangeEnd = vi.fn()
    const wrapper = render(ColorPicker, {
      defaultValue: '#ff0000',
      onChange,
      onChangeEnd,
      saturationLabel: 'Saturation',
    })

    await wrapper.find('[aria-label="Saturation"]').trigger('keydown', { key: 'ArrowLeft' })
    expect(onChange).toHaveBeenCalled()
    expect(onChangeEnd).toHaveBeenCalled()
  })

  describe('Vue-specific behavior (v-model)', () => {
    it('supports v-model in both directions', async () => {
      const value = ref<string>('#ff0000')
      const { container } = renderUi(() =>
        h(ColorPicker, {
          name: 'color',
          withPicker: false,
          swatches: ['#ff0000', '#00ff00'],
          modelValue: value.value,
          'onUpdate:modelValue': (next: string) => (value.value = next),
        }),
      )
      await userEvent.click(container.querySelector('[aria-label="#00ff00"]')!)
      expect(value.value).toBe('#00ff00')

      value.value = '#00ff00'
      await flush()
      value.value = '#ff0000'
      await flush()
      expect(container.querySelector<HTMLInputElement>('input[type="hidden"]')!.value).toBe(
        '#ff0000',
      )
    })
  })
})
