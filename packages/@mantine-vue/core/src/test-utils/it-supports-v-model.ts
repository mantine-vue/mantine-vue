import { describe, expect, it, vi } from 'vitest'
import { h, ref, type Component } from 'vue'
import { fireEvent, userEvent } from './dom'
import { flush, render } from './render'

interface SupportsVModelOptions {
  component: Component
  props?: Record<string, any>
  /** Selector of the native control that holds the value */
  selector: string
  /** `text` controls are typed into, `checked` controls are clicked */
  kind: 'text' | 'checked'
}

/**
 * `v-model` (`modelValue` + `update:modelValue`) syncs in both directions and
 * `onChange` receives the raw value.
 */
export function itSupportsVModel(
  options: SupportsVModelOptions,
  name = 'supports v-model in both directions',
) {
  describe('Vue-specific behavior (v-model)', () => {
    it(name, async () => {
      const text = options.kind === 'text'
      const value = ref<string | boolean>(text ? 'initial' : false)
      const onChange = vi.fn()
      const { container } = render(() =>
        h(options.component, {
          ...options.props,
          modelValue: value.value,
          'onUpdate:modelValue': (next: string | boolean) => (value.value = next),
          onChange,
        }),
      )
      const control = container.querySelector<HTMLInputElement>(options.selector)!
      const read = () => (text ? control.value : control.checked)

      value.value = text ? 'external' : true
      await flush()
      expect(read()).toBe(value.value)

      if (text) {
        await fireEvent.input(control, 'user')
      } else {
        await userEvent.click(control)
      }

      const expected = text ? 'user' : false
      expect(value.value).toBe(expected)
      expect(onChange).toHaveBeenLastCalledWith(expected)
    })
  })
}
