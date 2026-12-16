import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import {
  fireEvent,
  getByRole,
  inputDefaultProps,
  inputStylesApiSelectors,
  queryAllByRole,
  render,
  tests,
  renderToHtml,
} from '@mantine-vue-tests/core'
import { ColorInput } from './index'

const defaultProps = {
  ...inputDefaultProps,
}

function renderInput(component: any, props: Record<string, any>) {
  return render(() => h(component, props)).wrapper
}

function withProvider(component: any, props: Record<string, any> = {}, slots?: any) {
  return render(() => h(component, props, slots)).wrapper
}

describe('@mantine-vue/core/ColorInput', () => {
  tests.itSupportsSystemProps({
    component: ColorInput,
    props: defaultProps,
    varsResolver: true,
    displayName: 'ColorInput',
    stylesApiSelectors: [...inputStylesApiSelectors],
  })

  tests.itSupportsInputProps({
    component: ColorInput,
    props: defaultProps,
    selector: 'input',
  })

  tests.itSupportsSharedInputDefaults({
    component: ColorInput,
    props: defaultProps,
    componentName: 'ColorInput',
  })

  it('restores the last valid value on blur when text is appended to an hsl color', async () => {
    const { container } = render(() =>
      h(ColorInput, { defaultValue: 'hsl(210, 50%, 40%)', format: 'hsl' }),
    )
    const input = container.querySelector('input')!
    input.value = 'hsl(210, 50%, 40%)abc'
    await fireEvent.input(input)
    await fireEvent.blur(input)

    expect(input.value).toBe('hsl(210, 50%, 40%)')
  })

  it('passes fullWidth prop to ColorPicker', () => {
    render(() =>
      h(ColorInput, { popoverProps: { opened: true, withinPortal: false }, fullWidth: true }),
    )
    expect(document.querySelector('.mantine-ColorInput-dropdown [data-full-width]')).not.toBeNull()
  })

  it('blocks swatch changes when disabled with a controlled open popover', async () => {
    const onChange = vi.fn()
    const props = (disabled: boolean) => ({
      disabled,
      fixOnBlur: false,
      defaultValue: '#ff0000',
      swatches: ['#ff0000', '#0000ff'],
      popoverProps: { opened: true, transitionProps: { duration: 0 } },
      onChange,
    })
    const swatch = () => queryAllByRole('button', { name: '#0000ff' })
    const { rerender } = render(() => h(ColorInput, props(false)))
    expect(swatch()).toHaveLength(1)

    await rerender(() => h(ColorInput, props(true)))
    expect(swatch()).toHaveLength(0)
    expect(onChange).not.toHaveBeenCalled()

    await rerender(() => h(ColorInput, props(false)))
    await fireEvent.click(getByRole('button', { name: '#0000ff' }))
    expect(onChange).toHaveBeenCalledWith('#0000ff')
  })

  it('tracks valid ColorInput values and fixes invalid values on blur', async () => {
    const wrapper = renderInput(ColorInput, { defaultValue: '#ff0000', label: 'Color' })
    const input = wrapper.find('input')
    await input.setValue('invalid')
    await input.trigger('blur')
    expect((input.element as HTMLInputElement).value).toBe('#ff0000')
    expect(wrapper.text()).toContain('Color')
  })

  it('does not open the ColorInput dropdown when disabled', async () => {
    const onChange = vi.fn()
    const wrapper = renderInput(ColorInput, {
      disabled: true,
      swatches: ['#ff0000'],
      withPicker: false,
      onChange,
    })
    await wrapper.find('input').trigger('focus')
    await wrapper.find('input').trigger('click')
    expect(wrapper.find('.mantine-ColorPicker-swatch').exists()).toBe(false)
    expect(onChange).not.toHaveBeenCalled()
  })

  it('renders Mantine eye dropper action icon and picks color', async () => {
    const onChangeEnd = vi.fn()
    vi.stubGlobal(
      'EyeDropper',
      class {
        open() {
          return Promise.resolve({ sRGBHex: '#00ff00' })
        }
      },
    )

    const wrapper = renderInput(ColorInput, { defaultValue: '#ff0000', onChangeEnd })
    const button = wrapper.find('button[aria-label="Pick color from screen"]')

    expect(button.exists()).toBe(true)
    expect(button.find('svg').exists()).toBe(true)
    expect(button.find('path[d="M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0"]').exists()).toBe(true)
    expect(button.text()).toBe('')

    await button.trigger('click')
    await Promise.resolve()

    expect((wrapper.find('input').element as HTMLInputElement).value).toBe('#00ff00')
    expect(onChangeEnd).toHaveBeenCalledWith('#00ff00')
  })

  it('ColorInput: renders #eyeDropperIcon slot, it wins over the eyeDropperIcon prop', () => {
    ;(window as any).EyeDropper = class {}

    const fromSlot = withProvider(
      ColorInput,
      {},
      { eyeDropperIcon: () => h('span', { class: 'slot-eye' }, 'E') },
    )
    expect(fromSlot.find('.slot-eye').exists()).toBe(true)

    const both = withProvider(
      ColorInput,
      { eyeDropperIcon: h('span', { class: 'prop-eye' }, 'E') },
      { eyeDropperIcon: () => h('span', { class: 'slot-eye' }, 'E') },
    )
    expect(both.find('.slot-eye').exists()).toBe(true)
    expect(both.find('.prop-eye').exists()).toBe(false)

    delete (window as any).EyeDropper
  })

  describe('Vue-specific behavior (SSR)', () => {
    it('renders its default value during SSR', async () => {
      const html = await renderToHtml(() =>
        h(ColorInput, { defaultValue: '#fff', popoverProps: { withinPortal: false } }),
      )
      expect(html).toContain('#fff')
    })
  })
})
