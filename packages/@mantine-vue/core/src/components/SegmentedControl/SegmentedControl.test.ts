import { describe, expect, it, vi } from 'vitest'
import { createSSRApp, h, nextTick, ref } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { getAllByRole, render, tests, userEvent, flush } from '@mantine-vue-tests/core'
import { MantineProvider } from '../../core'
import { SegmentedControl } from './SegmentedControl'

const defaultProps = {
  transitionDuration: 0,
  data: ['First', 'Second', 'Third'],
}

const radios = () => getAllByRole('radio') as HTMLInputElement[]
const getIndicator = () =>
  document.querySelector<HTMLElement>('.mantine-SegmentedControl-indicator')

describe('@mantine-vue/core/SegmentedControl', () => {
  tests.itSupportsSystemProps({
    component: SegmentedControl,
    props: defaultProps,
    varsResolver: true,
    displayName: 'SegmentedControl',
    stylesApiSelectors: ['root', 'label', 'input', 'control', 'indicator', 'innerLabel'],
  })

  it('does not call Math.random during server rendering', async () => {
    const spy = vi.spyOn(Math, 'random')
    try {
      await renderToString(
        createSSRApp({
          render: () => h(MantineProvider, null, () => h(SegmentedControl, defaultProps)),
        }),
      )
      expect(spy).not.toHaveBeenCalled()
    } finally {
      spy.mockRestore()
    }
  })

  it('prevents value changes when readOnly is true', async () => {
    const spy = vi.fn()
    render(() =>
      h(SegmentedControl, { ...defaultProps, modelValue: 'First', onChange: spy, readOnly: true }),
    )

    expect(radios()[0].checked).toBe(true)
    await userEvent.click(radios()[1])

    expect(radios()[0].checked).toBe(true)
    expect(radios()[1].checked).toBe(false)
    expect(spy).not.toHaveBeenCalled()
  })

  it('allows value changes when readOnly is false', async () => {
    const spy = vi.fn()
    render(() =>
      h(SegmentedControl, {
        ...defaultProps,
        modelValue: 'First',
        onChange: spy,
        readOnly: false,
      }),
    )

    expect(radios()[0].checked).toBe(true)
    await userEvent.click(radios()[1])

    expect(spy).toHaveBeenCalledWith('Second')
  })

  it('keeps the indicator mounted when data is replaced with a list of the same length', async () => {
    const minutes = ['10', '30', '60']
    const days = ['7', '30', '90']
    const swapped = ref(false)

    render(() =>
      h(SegmentedControl, {
        transitionDuration: 0,
        data: swapped.value ? days : minutes,
        modelValue: swapped.value ? '7' : '10',
        onChange: () => {},
      }),
    )
    await nextTick()
    expect(getIndicator()).not.toBe(null)

    for (let index = 0; index < 3; index += 1) {
      swapped.value = !swapped.value
      await nextTick()
      await nextTick()
      expect(getIndicator()).not.toBe(null)
    }
  })

  it('does not keep a detached label as the indicator target when the selected item is removed', async () => {
    const removed = ref(false)

    render(() =>
      h(SegmentedControl, {
        transitionDuration: 0,
        data: removed.value ? ['1', '2'] : ['1', '2', '3'],
        modelValue: '3',
        onChange: () => {},
      }),
    )
    await nextTick()
    expect(getIndicator()).not.toBe(null)

    removed.value = true
    await nextTick()
    await nextTick()

    expect(getIndicator()).toBe(null)
  })

  it('moves the indicator with the selected item when data order changes', async () => {
    const original = Element.prototype.getBoundingClientRect
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: Element) {
        const rect = original.call(this)
        const control = this.closest('.mantine-SegmentedControl-control')
        if (!control || !control.parentElement) {
          return rect
        }

        const index = Array.from(control.parentElement.children)
          .filter((node) => node.classList.contains('mantine-SegmentedControl-control'))
          .indexOf(control)

        return { ...rect, top: index * 40, height: 40, width: 100 } as DOMRect
      },
    )

    try {
      const reversed = ref(false)
      render(() =>
        h(SegmentedControl, {
          transitionDuration: 0,
          orientation: 'vertical',
          data: reversed.value ? ['3', '2', '1'] : ['1', '2', '3'],
          modelValue: '1',
          onChange: () => {},
        }),
      )
      await nextTick()
      await nextTick()
      expect(getIndicator()!.style.transform).toBe('translateY(0px) translateX(0px)')

      reversed.value = true
      await nextTick()
      await nextTick()
      await nextTick()

      expect(getIndicator()!.style.transform).toBe('translateY(80px) translateX(0px)')
    } finally {
      vi.restoreAllMocks()
    }
  })

  describe('Vue-specific behavior', () => {
    function withProvider(component: any) {
      return render(() => component()).wrapper
    }

    it('renders data as radio controls and changes uncontrolled value', async () => {
      const wrapper = withProvider(() =>
        h(SegmentedControl, { data: ['First', 'Second', 'Third'], transitionDuration: 0 }),
      )
      const radios = wrapper.findAll('input[type="radio"]')

      expect(radios).toHaveLength(3)
      expect(radios[0].element.checked).toBe(true)

      await radios[1].trigger('click')

      expect(wrapper.findAll('input[type="radio"]')[1].element.checked).toBe(true)
    })
    it('supports scoped label slots and keeps rendering Vue nodes from data', () => {
      const slotted = withProvider(() =>
        h(
          SegmentedControl,
          {
            data: [
              { value: 'one', label: 'One' },
              { value: 'two', label: 'Two' },
            ],
          },
          {
            label: ({ item }: any) =>
              h('span', { class: `slot-label-${item.value}` }, `Slot ${item.label}`),
          },
        ),
      )

      expect(slotted.find('.slot-label-one').text()).toBe('Slot One')
      expect(slotted.find('.slot-label-two').text()).toBe('Slot Two')

      const nodeLabel = withProvider(() =>
        h(SegmentedControl, {
          data: [{ value: 'node', label: h('strong', { class: 'node-label' }, 'Node label') }],
        }),
      )

      expect(nodeLabel.find('.node-label').text()).toBe('Node label')
    })
    it('supports disabled items and object data', async () => {
      const onChange = vi.fn()
      const wrapper = withProvider(() =>
        h(SegmentedControl, {
          data: [
            { value: 'one', label: 'One' },
            { value: 'two', label: 'Two', disabled: true },
          ],
          onChange,
        }),
      )

      expect(wrapper.text()).toContain('One')
      expect(wrapper.text()).toContain('Two')
      expect(wrapper.findAll('input')[1].attributes('disabled')).toBeDefined()
    })
  })

  describe('Vue-specific behavior (v-model)', () => {
    it('supports v-model in both directions', async () => {
      const value = ref<string>('a')
      const { container } = render(() =>
        h(SegmentedControl, {
          data: ['a', 'b'],
          modelValue: value.value,
          'onUpdate:modelValue': (next: string) => (value.value = next),
        }),
      )
      const inputs = container.querySelectorAll<HTMLInputElement>('input')

      await userEvent.click(inputs[1])
      expect(value.value).toBe('b')

      value.value = 'a'
      await flush()
      expect(inputs[0].checked).toBe(true)
    })
  })
})
