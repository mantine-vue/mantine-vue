import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { render as renderUi } from '@mantine-vue-tests/core'
import { ColorSlider } from '../ColorSlider/ColorSlider'
import { HueSlider } from './HueSlider'

function render(component: any, props: Record<string, any>) {
  return renderUi(() => h(component, props)).wrapper
}

describe('@mantine-vue/core/HueSlider', () => {
  it('exports the generic slider and updates HueSlider with keyboard', async () => {
    expect(ColorSlider).toBeDefined()
    const onChange = vi.fn()
    const onChangeEnd = vi.fn()
    const wrapper = render(HueSlider, {
      modelValue: 180,
      onChange,
      onChangeEnd,
      'aria-label': 'Hue',
    })
    const slider = wrapper.find('[role="slider"]')

    expect(slider.attributes('aria-valuemax')).toBe('360')
    expect(slider.attributes('aria-label')).toBe('Hue')
    await slider.trigger('keydown', { key: 'ArrowRight' })
    expect(onChange).toHaveBeenLastCalledWith(198)
    expect(onChangeEnd).toHaveBeenLastCalledWith(198)
  })
})
