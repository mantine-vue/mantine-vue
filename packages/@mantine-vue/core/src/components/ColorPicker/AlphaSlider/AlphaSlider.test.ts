import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { render as renderUi } from '@mantine-vue-tests/core'
import { AlphaSlider } from './AlphaSlider'

function render(component: any, props: Record<string, any>) {
  return renderUi(() => h(component, props)).wrapper
}

describe('@mantine-vue/core/AlphaSlider', () => {
  it('rounds AlphaSlider values', async () => {
    const onChange = vi.fn()
    const wrapper = render(AlphaSlider, { modelValue: 0.5, color: '#ff0000', onChange })
    await wrapper.find('[role="slider"]').trigger('keydown', { key: 'ArrowRight' })
    expect(onChange).toHaveBeenLastCalledWith(0.55)
    expect(wrapper.find('[data-alpha]').exists()).toBe(true)
  })
})
