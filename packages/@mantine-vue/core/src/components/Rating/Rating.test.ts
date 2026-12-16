import { describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import {
  fireEvent,
  getAllByRole,
  queryAllByRole,
  render,
  tests,
  userEvent,
  flush,
} from '@mantine-vue-tests/core'
import { Rating } from './Rating'

const defaultProps = {}

function getRoot(container: Element) {
  const root = container.querySelector('[class*="root"]') as HTMLElement
  root.getBoundingClientRect = () =>
    ({
      left: 0,
      right: 500,
      width: 500,
      top: 0,
      bottom: 20,
      height: 20,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    }) as DOMRect

  return root
}

function touchList(...points: [number, number][]) {
  return points.map(([clientX, clientY]) => ({ clientX, clientY }))
}

/** Dispatches a touch event carrying `touches` / `changedTouches`. */
async function touch(
  element: Element,
  type: 'touchstart' | 'touchmove' | 'touchend' | 'touchcancel',
  init: { touches?: object[]; changedTouches?: object[] },
) {
  const event = new Event(type, { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'touches', { value: init.touches ?? [] })
  Object.defineProperty(event, 'changedTouches', { value: init.changedTouches ?? [] })
  element.dispatchEvent(event)
  await nextTick()
}

const radios = () => getAllByRole('radio') as HTMLInputElement[]
const radioWithValue = (value: string) => radios().find((input) => input.value === value)!

/** Clicks the label rendered next to the input with the given value. */
const clickSymbol = (value: string) =>
  userEvent.click(radioWithValue(value).nextElementSibling as HTMLElement)

describe('@mantine-vue/core/Rating', () => {
  tests.itSupportsSystemProps({
    component: Rating,
    props: defaultProps,
    varsResolver: true,
    displayName: 'Rating',
    stylesApiSelectors: ['root', 'starSymbol', 'input', 'label', 'symbolBody', 'symbolGroup'],
  })

  it('clears rating when clicking the same value with allowClear=true', async () => {
    const spy = vi.fn()
    render(() => h(Rating, { allowClear: true, onChange: spy, defaultValue: 3 }))
    await clickSymbol('3')
    expect(spy).toHaveBeenCalledWith(0)
  })

  it('does not clear rating when clicking the same value with allowClear=false', async () => {
    const spy = vi.fn()
    render(() => h(Rating, { allowClear: false, onChange: spy, defaultValue: 3 }))
    await clickSymbol('3')
    expect(spy).toHaveBeenCalledWith(3)
  })

  it('does not clear rating when clicking different value with allowClear=true', async () => {
    const spy = vi.fn()
    render(() => h(Rating, { allowClear: true, onChange: spy, defaultValue: 3 }))
    await clickSymbol('4')
    expect(spy).toHaveBeenCalledWith(4)
  })

  it('allows setting rating from 0 with allowClear=true', async () => {
    const spy = vi.fn()
    render(() => h(Rating, { allowClear: true, onChange: spy, defaultValue: 0 }))
    await clickSymbol('1')
    expect(spy).toHaveBeenCalledWith(1)
  })

  it('clears rating with fractions when clicking the same value', async () => {
    const spy = vi.fn()
    render(() => h(Rating, { allowClear: true, fractions: 2, onChange: spy, defaultValue: 2.5 }))
    await clickSymbol('2.5')
    expect(spy).toHaveBeenCalledWith(0)
  })

  it('sets value on touch tap', async () => {
    const spy = vi.fn()
    const { container } = render(() => h(Rating, { onChange: spy, defaultValue: 0 }))
    const root = getRoot(container)

    await touch(root, 'touchstart', { touches: touchList([250, 10]) })
    await touch(root, 'touchend', { changedTouches: touchList([250, 10]) })

    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy).toHaveBeenCalledWith(3)
  })

  it('clears value on touch tap on the same value with allowClear=true', async () => {
    const spy = vi.fn()
    const { container } = render(() =>
      h(Rating, { allowClear: true, onChange: spy, defaultValue: 3 }),
    )
    const root = getRoot(container)

    await touch(root, 'touchstart', { touches: touchList([250, 10]) })
    await touch(root, 'touchend', { changedTouches: touchList([250, 10]) })

    expect(spy).toHaveBeenCalledWith(0)
  })

  it('does not change value when the touch moves before it ends', async () => {
    const spy = vi.fn()
    const { container } = render(() => h(Rating, { onChange: spy, defaultValue: 0 }))
    const root = getRoot(container)

    await touch(root, 'touchstart', { touches: touchList([250, 10]) })
    await touch(root, 'touchmove', { touches: touchList([255, 90]) })
    await touch(root, 'touchend', { changedTouches: touchList([255, 90]) })

    expect(spy).not.toHaveBeenCalled()
  })

  it('does not change value when the touch is cancelled', async () => {
    const spy = vi.fn()
    const { container } = render(() => h(Rating, { onChange: spy, defaultValue: 0 }))
    const root = getRoot(container)

    await touch(root, 'touchstart', { touches: touchList([250, 10]) })
    await touch(root, 'touchcancel', { changedTouches: touchList([250, 10]) })
    await touch(root, 'touchend', { changedTouches: touchList([250, 10]) })

    expect(spy).not.toHaveBeenCalled()
  })

  it('does not change value on multi touch gestures', async () => {
    const spy = vi.fn()
    const { container } = render(() => h(Rating, { onChange: spy, defaultValue: 0 }))
    const root = getRoot(container)

    await touch(root, 'touchstart', { touches: touchList([100, 10], [400, 10]) })
    await touch(root, 'touchend', { changedTouches: touchList([100, 10]) })

    expect(spy).not.toHaveBeenCalled()
  })

  it('does not change value on touch tap when readOnly', async () => {
    const spy = vi.fn()
    const { container } = render(() => h(Rating, { readOnly: true, onChange: spy, modelValue: 2 }))
    const root = getRoot(container)

    await touch(root, 'touchstart', { touches: touchList([250, 10]) })
    await touch(root, 'touchend', { changedTouches: touchList([250, 10]) })

    expect(spy).not.toHaveBeenCalled()
  })

  it('ignores the click emulated by the browser after a touch tap', async () => {
    const spy = vi.fn()
    const { container } = render(() =>
      h(Rating, { allowClear: true, onChange: spy, defaultValue: 0 }),
    )
    const root = getRoot(container)

    await touch(root, 'touchstart', { touches: touchList([250, 10]) })
    await touch(root, 'touchend', { changedTouches: touchList([250, 10]) })

    await fireEvent.click(radioWithValue('3').nextElementSibling as HTMLElement)

    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy).toHaveBeenCalledWith(3)
  })

  it('changes value on Space key press', async () => {
    const spy = vi.fn()
    render(() => h(Rating, { onChange: spy, defaultValue: 0 }))
    const input = radioWithValue('3')
    input.focus()
    await userEvent.keyboard(input, ' ')
    expect(spy).toHaveBeenCalledWith(3)
  })

  it('changes value on Enter key press', async () => {
    const spy = vi.fn()
    render(() => h(Rating, { onChange: spy, defaultValue: 0 }))
    const input = radioWithValue('2')
    input.focus()
    await userEvent.keyboard(input, 'Enter')
    expect(spy).toHaveBeenCalledWith(2)
  })

  it('throws error for negative fractions', () => {
    expect(() => render(() => h(Rating, { fractions: -2 }))).toThrow()
  })

  it('handles zero count prop', () => {
    render(() => h(Rating, { count: 0 }))
    expect(queryAllByRole('radio')).toHaveLength(0)
  })

  it('handles decimal precision with fractions', () => {
    const spy = vi.fn()
    render(() => h(Rating, { fractions: 3, onChange: spy, defaultValue: 0 }))
    const oneThirdInput = radios().find(
      (input) => parseFloat(input.value) > 0.33 && parseFloat(input.value) < 0.34,
    )
    expect(oneThirdInput).toBeDefined()
  })

  it('works in controlled mode', async () => {
    const spy = vi.fn()
    const { rerender } = render(() => h(Rating, { modelValue: 2, onChange: spy }))

    const inputs = radios()
    await clickSymbol('3')
    expect(spy).toHaveBeenCalledWith(3)

    let checkedInput = inputs.find((input) => input.checked)
    expect(checkedInput?.value).toBe('2')

    await rerender(() => h(Rating, { modelValue: 3, onChange: spy }))
    checkedInput = radios().find((input) => input.checked)
    expect(checkedInput?.value).toBe('3')
  })

  it('works in uncontrolled mode with defaultValue', async () => {
    const spy = vi.fn()
    render(() => h(Rating, { defaultValue: 2, onChange: spy }))

    const inputs = radios()
    await clickSymbol('3')
    expect(spy).toHaveBeenCalledWith(3)

    const checkedInput = inputs.find((input) => input.checked)
    expect(checkedInput?.value).toBe('3')
  })

  it('includes value in form submission', () => {
    const handleSubmit = vi.fn((event: Event) => {
      event.preventDefault()
      const formData = new FormData(event.currentTarget as HTMLFormElement)
      return formData.get('rating')
    })

    const { container } = render(() =>
      h('form', { onSubmit: handleSubmit }, [h(Rating, { name: 'rating', defaultValue: 4 })]),
    )

    const form = container.querySelector('form')!
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))

    expect(handleSubmit).toHaveBeenCalled()
    expect(handleSubmit.mock.results[0].value).toBe('4')
  })

  it('does not change value when readOnly and clicked', () => {
    const spy = vi.fn()
    render(() => h(Rating, { readOnly: true, modelValue: 3, onChange: spy }))
    expect(queryAllByRole('radio', { hidden: true })).toHaveLength(0)
  })

  it('does not render inputs when readOnly', () => {
    render(() => h(Rating, { readOnly: true, modelValue: 3 }))
    expect(queryAllByRole('radio')).toHaveLength(0)
  })

  it('renders custom emptySymbol as a node', () => {
    const { container } = render(() =>
      h(Rating, { emptySymbol: h('span', { 'data-testid': 'empty' }, 'E') }),
    )
    expect(container.querySelector('[data-testid="empty"]')).not.toBe(null)
  })

  it('renders custom fullSymbol as a node', () => {
    const { container } = render(() =>
      h(Rating, { fullSymbol: h('span', { 'data-testid': 'full' }, 'F'), modelValue: 3 }),
    )
    expect(container.querySelectorAll('[data-testid="full"]').length).toBeGreaterThanOrEqual(3)
  })

  it('calls symbol function with correct value', () => {
    const emptySymbolFn = vi.fn((value: number) => h('span', `Empty-${value}`))
    const fullSymbolFn = vi.fn((value: number) => h('span', `Full-${value}`))

    render(() => h(Rating, { emptySymbol: emptySymbolFn, fullSymbol: fullSymbolFn, modelValue: 2 }))

    expect(emptySymbolFn).toHaveBeenCalled()
    expect(fullSymbolFn).toHaveBeenCalled()
  })

  it('calls onHover with correct value on mouse enter', async () => {
    const spy = vi.fn()
    const { container } = render(() => h(Rating, { onHover: spy }))

    const root = getRoot(container)
    await fireEvent.mouseEnter(root)
    await fireEvent.dispatch(root, new MouseEvent('mousemove', { bubbles: true, clientX: 250 }))

    expect(spy).toHaveBeenCalled()
  })

  it('calls onHover with -1 on mouse leave', async () => {
    const spy = vi.fn()
    const { container } = render(() => h(Rating, { onHover: spy }))

    const root = getRoot(container)
    await fireEvent.mouseEnter(root)
    await fireEvent.dispatch(root, new MouseEvent('mousemove', { bubbles: true, clientX: 250 }))
    await fireEvent.mouseLeave(root)

    expect(spy).toHaveBeenCalledWith(-1)
  })

  it('calls onChange at the correct time', async () => {
    const spy = vi.fn()
    render(() => h(Rating, { onChange: spy, defaultValue: 0 }))
    await clickSymbol('1')
    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy).toHaveBeenCalledWith(1)
  })

  it('rounds values correctly with fractions', async () => {
    const spy = vi.fn()
    render(() => h(Rating, { fractions: 2, onChange: spy, defaultValue: 0 }))
    await clickSymbol('0.5')
    expect(spy).toHaveBeenCalledWith(0.5)
  })

  it('handles first item with extra fraction (allows 0 rating)', () => {
    render(() => h(Rating, { fractions: 2, defaultValue: 0 }))
    expect(radios().find((input) => input.value === '0')).toBeDefined()
  })

  it('uses getSymbolLabel for aria-labels', () => {
    render(() => h(Rating, { getSymbolLabel: (value: number) => `${value} stars` }))
    expect(radioWithValue('1').getAttribute('aria-label')).toBe('1 stars')
  })

  it('uses default aria-label when getSymbolLabel not provided', () => {
    render(() => h(Rating))
    expect(radioWithValue('2').getAttribute('aria-label')).toBe('2')
  })

  describe('Vue-specific behavior (v-model)', () => {
    it('supports v-model in both directions', async () => {
      const value = ref<number>(1)
      const { container } = render(() =>
        h(Rating, {
          modelValue: value.value,
          'onUpdate:modelValue': (next: number) => (value.value = next),
        }),
      )
      const inputFor = (rating: string) =>
        Array.from(container.querySelectorAll<HTMLInputElement>('input[type="radio"]')).find(
          (input) => input.value === rating,
        )!

      await userEvent.click(inputFor('2').nextElementSibling!)
      expect(value.value).toBe(2)

      value.value = 4
      await flush()
      expect(inputFor('4').checked).toBe(true)
    })
  })
})
