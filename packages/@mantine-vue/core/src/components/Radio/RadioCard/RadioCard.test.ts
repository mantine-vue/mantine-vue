import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { fireEvent, getAllByRole, getByRole, render, tests } from '@mantine-vue-tests/core'
import { RadioGroup } from '../RadioGroup/RadioGroup'
import { RadioIndicator } from '../RadioIndicator/RadioIndicator'
import { RadioCard } from './RadioCard'

const defaultProps = {}

const radios = () => getAllByRole('radio') as HTMLElement[]

/** Three (or `count`) `RadioCard`s sharing one name. */
const cards = (count = 3) =>
  h(
    'div',
    Array.from({ length: count }, (_, index) =>
      h(RadioCard, { name: 'test', value: String(index + 1) }, () => `Option ${index + 1}`),
    ),
  )

describe('@mantine-vue/core/RadioCard', () => {
  tests.itSupportsSystemProps({
    component: RadioCard,
    props: defaultProps,
    varsResolver: true,
    children: true,
    displayName: 'RadioCard',
    stylesApiSelectors: ['card'],
  })

  it('sets aria-checked attribute based on checked prop', async () => {
    const { rerender } = render(() => h(RadioCard, { checked: true }))
    expect(getByRole('radio').getAttribute('aria-checked')).toBe('true')

    await rerender(() => h(RadioCard, { checked: false }))
    expect(getByRole('radio').getAttribute('aria-checked')).toBe('false')
  })

  it('sets data-checked attribute based on checked prop', async () => {
    const { rerender } = render(() => h(RadioCard, { checked: true }))
    expect(getByRole('radio').getAttribute('data-checked')).toBe('true')

    await rerender(() => h(RadioCard, { checked: false }))
    expect(getByRole('radio').hasAttribute('data-checked')).toBe(false)
  })

  it('sets data-with-border attribute based on withBorder prop', async () => {
    const { rerender } = render(() => h(RadioCard, { withBorder: true }))
    expect(getByRole('radio').getAttribute('data-with-border')).toBe('true')

    await rerender(() => h(RadioCard, { withBorder: false }))
    expect(getByRole('radio').hasAttribute('data-with-border')).toBe(false)
  })

  it('handles arrow down keyboard navigation', async () => {
    render(() => cards())
    radios()[0].focus()
    await fireEvent.keyDown(radios()[0], { code: 'ArrowDown' })
    expect(document.activeElement).toBe(radios()[1])
  })

  it('handles arrow up keyboard navigation', async () => {
    render(() => cards())
    radios()[1].focus()
    await fireEvent.keyDown(radios()[1], { code: 'ArrowUp' })
    expect(document.activeElement).toBe(radios()[0])
  })

  it('wraps around when navigating with arrow down from last item', async () => {
    render(() => cards(2))
    radios()[1].focus()
    await fireEvent.keyDown(radios()[1], { code: 'ArrowDown' })
    expect(document.activeElement).toBe(radios()[0])
  })

  it('wraps around when navigating with arrow up from first item', async () => {
    render(() => cards(2))
    radios()[0].focus()
    await fireEvent.keyDown(radios()[0], { code: 'ArrowUp' })
    expect(document.activeElement).toBe(radios()[1])
  })

  it('integrates with RadioGroup context for value', () => {
    render(() =>
      h(RadioGroup, { modelValue: '2' }, () => [
        h(RadioCard, { value: '1' }, () => 'Option 1'),
        h(RadioCard, { value: '2' }, () => 'Option 2'),
        h(RadioCard, { value: '3' }, () => 'Option 3'),
      ]),
    )

    expect(radios()[1].getAttribute('aria-checked')).toBe('true')
    expect(radios()[0].getAttribute('aria-checked')).toBe('false')
    expect(radios()[2].getAttribute('aria-checked')).toBe('false')
  })

  it('integrates with RadioGroup context for name', () => {
    render(() =>
      h(RadioGroup, { name: 'group-name' }, () => [
        h(RadioCard, { value: '1' }, () => 'Option 1'),
        h(RadioCard, { value: '2' }, () => 'Option 2'),
      ]),
    )

    radios().forEach((radio) => {
      expect(radio.getAttribute('name')).toBe('group-name')
    })
  })

  it('calls RadioGroup onChange when clicked', async () => {
    const spy = vi.fn()
    render(() =>
      h(RadioGroup, { modelValue: '1', onChange: spy }, () => [
        h(RadioCard, { value: '1' }, () => 'Option 1'),
        h(RadioCard, { value: '2' }, () => 'Option 2'),
      ]),
    )

    await fireEvent.click(radios()[1])
    expect(spy).toHaveBeenCalledWith('2')
  })

  describe('Vue-specific behavior', () => {
    function withProvider(component: any) {
      return render(() => component()).wrapper
    }

    it('Radio.Card provides checked state to Radio.Indicator', async () => {
      const wrapper = withProvider(() =>
        h(RadioGroup, { defaultValue: 'first', name: 'radio-cards' }, () => [
          h(RadioCard, { value: 'first' }, () => h(RadioIndicator, { 'data-testid': 'first' })),
          h(RadioCard, { value: 'second' }, () => h(RadioIndicator, { 'data-testid': 'second' })),
        ]),
      )

      expect(wrapper.find('[data-testid="first"]').attributes('data-checked')).toBe('true')
      expect(wrapper.find('[data-testid="second"]').attributes('data-checked')).toBeUndefined()

      await wrapper.findAll('[role="radio"]')[1].trigger('click')

      expect(wrapper.find('[data-testid="first"]').attributes('data-checked')).toBeUndefined()
      expect(wrapper.find('[data-testid="second"]').attributes('data-checked')).toBe('true')
    })
  })
})
