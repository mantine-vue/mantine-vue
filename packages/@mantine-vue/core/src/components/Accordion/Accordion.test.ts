import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { getAllByRole, queryAllByText, render, tests, userEvent } from '@mantine-vue-tests/core'
import {
  Accordion,
  AccordionChevron,
  AccordionControl,
  AccordionItem,
  AccordionPanel,
} from './index'

const items = (controlProps: Record<string, any>[] = []) => [
  h(AccordionItem, { value: 'item-1' }, () => [
    h(AccordionControl, { icon: '$$', ...controlProps[0] }, () => 'Label 1'),
    h(AccordionPanel, null, () => 'test-item-1'),
  ]),
  h(AccordionItem, { value: 'item-2' }, () => [
    h(AccordionControl, controlProps[1] ?? null, () => 'Label 2'),
    h(AccordionPanel, null, () => 'test-item-2'),
  ]),
  h(AccordionItem, { value: 'item-3' }, () => [
    h(AccordionControl, controlProps[2] ?? null, () => 'Label 3'),
    h(AccordionPanel, null, () => 'test-item-3'),
  ]),
]

const defaultProps = {
  transitionDuration: 0,
  defaultValue: 'item-1',
}

function renderAccordion(props: Record<string, any> = {}, controlProps?: Record<string, any>[]) {
  return render(() => h(Accordion, { ...defaultProps, ...props }, () => items(controlProps)))
}

const buttons = () => getAllByRole('button')
const isVisible = (text: string) => queryAllByText(text).length > 0

function renderSlots(component: any, props: Record<string, any> = {}, slots?: any) {
  return render(() => h(component, props, slots)).wrapper
}

describe('@mantine-vue/core/Accordion', () => {
  tests.itFollowsParentChildren({ component: Accordion })

  tests.itSupportsSystemProps({
    component: Accordion,
    props: defaultProps,
    slots: { default: () => items() },
    varsResolver: true,
    displayName: 'Accordion',
    stylesApiSelectors: ['root', 'chevron', 'content', 'control', 'icon', 'item', 'label'],
  })

  it('renders correct amount of items', () => {
    const { container } = renderAccordion()
    expect(container.querySelectorAll('.mantine-Accordion-item')).toHaveLength(3)
  })

  it('support uncontrolled state (multiple: false, default)', async () => {
    renderAccordion({ defaultValue: 'item-2' })
    expect(isVisible('test-item-2')).toBe(true)
    expect(isVisible('test-item-1')).toBe(false)

    await userEvent.click(buttons()[0])
    expect(isVisible('test-item-2')).toBe(false)
    expect(isVisible('test-item-1')).toBe(true)
  })

  it('support uncontrolled state (multiple: true)', async () => {
    renderAccordion({ multiple: true, defaultValue: ['item-2'] })
    expect(isVisible('test-item-1')).toBe(false)
    expect(isVisible('test-item-2')).toBe(true)

    await userEvent.click(buttons()[0])
    expect(isVisible('test-item-1')).toBe(true)
    expect(isVisible('test-item-2')).toBe(true)
  })

  it('supports navigating between items with up and down arrows (loop: true, default)', async () => {
    renderAccordion({ defaultValue: 'item-1' })

    await userEvent.keyboard(buttons()[0], 'ArrowDown')
    expect(document.activeElement).toBe(buttons()[1])

    await userEvent.keyboard(buttons()[2], 'ArrowUp')
    expect(document.activeElement).toBe(buttons()[1])

    await userEvent.keyboard(buttons()[2], 'ArrowDown')
    expect(document.activeElement).toBe(buttons()[0])

    await userEvent.keyboard(buttons()[0], 'ArrowUp')
    expect(document.activeElement).toBe(buttons()[2])
  })

  it('supports navigating between items with up and down arrows (loop: false)', async () => {
    renderAccordion({ defaultValue: 'item-1', loop: false })

    await userEvent.keyboard(buttons()[0], 'ArrowDown')
    expect(document.activeElement).toBe(buttons()[1])

    await userEvent.keyboard(buttons()[2], 'ArrowUp')
    expect(document.activeElement).toBe(buttons()[1])

    buttons()[2].focus()
    await userEvent.keyboard(buttons()[2], 'ArrowDown')
    expect(document.activeElement).toBe(buttons()[2])

    buttons()[0].focus()
    await userEvent.keyboard(buttons()[0], 'ArrowUp')
    expect(document.activeElement).toBe(buttons()[0])
  })

  it('moves focus to the first enabled control on Home when the first control is disabled', async () => {
    renderAccordion({ defaultValue: 'item-2' }, [{ disabled: true }])
    const controls = buttons()
    controls[2].focus()
    await userEvent.keyboard(controls[2], 'Home')
    expect(document.activeElement).toBe(controls[1])
  })

  it('moves focus to the last enabled control on End when the last control is disabled', async () => {
    renderAccordion({ defaultValue: 'item-2' }, [{}, {}, { disabled: true }])
    const controls = buttons()
    controls[0].focus()
    await userEvent.keyboard(controls[0], 'End')
    expect(document.activeElement).toBe(controls[1])
  })

  it('supports controlled state (multiple: false, default)', async () => {
    const spy = vi.fn()
    renderAccordion({ value: 'item-2', onChange: spy })

    expect(isVisible('test-item-2')).toBe(true)
    expect(isVisible('test-item-1')).toBe(false)

    await userEvent.click(buttons()[0])
    expect(spy).toHaveBeenCalledWith('item-1')

    expect(isVisible('test-item-2')).toBe(true)
    expect(isVisible('test-item-1')).toBe(false)
  })

  it('opens items initially based on defaultValue prop (multiple: false, default)', () => {
    renderAccordion({ defaultValue: 'item-3' })
    expect(isVisible('test-item-3')).toBe(true)
    expect(isVisible('test-item-2')).toBe(false)
    expect(isVisible('test-item-1')).toBe(false)
  })

  it('opens items initially based on defaultValue prop (multiple: true)', () => {
    renderAccordion({ multiple: true, defaultValue: ['item-3', 'item-1'] })
    expect(isVisible('test-item-3')).toBe(true)
    expect(isVisible('test-item-1')).toBe(true)
    expect(isVisible('test-item-2')).toBe(false)
  })

  it('handles tab key correctly', async () => {
    renderAccordion()
    expect(document.activeElement).toBe(document.body)

    await userEvent.tab()
    expect(document.activeElement).toBe(buttons()[0])

    await userEvent.tab()
    expect(document.activeElement).toBe(buttons()[1])

    await userEvent.tab()
    expect(document.activeElement).toBe(buttons()[2])

    await userEvent.tab()
    expect(document.activeElement).toBe(document.body)
  })

  it('does not toggle a disabled control and sets disabled attributes', async () => {
    const spy = vi.fn()
    render(() =>
      h(Accordion, { onChange: spy, transitionDuration: 0 }, () =>
        h(AccordionItem, { value: 'item-1' }, () => [
          h(AccordionControl, { disabled: true }, () => 'Label 1'),
          h(AccordionPanel, null, () => 'test-item-1'),
        ]),
      ),
    )

    const control = buttons()[0] as HTMLButtonElement
    expect(control.disabled).toBe(true)
    expect(control.hasAttribute('data-disabled')).toBe(true)

    await userEvent.click(control)
    expect(spy).not.toHaveBeenCalled()
  })

  it('sets data-rotate on the chevron of the opened item', () => {
    const { container } = renderAccordion({ defaultValue: 'item-1' })
    const chevrons = container.querySelectorAll('.mantine-Accordion-chevron')
    expect(chevrons[0].hasAttribute('data-rotate')).toBe(true)
    expect(chevrons[1].hasAttribute('data-rotate')).toBe(false)
  })

  it('does not set data-rotate when disableChevronRotation is set', () => {
    const { container } = renderAccordion({ defaultValue: 'item-1', disableChevronRotation: true })
    expect(container.querySelector('.mantine-Accordion-chevron')!.hasAttribute('data-rotate')).toBe(
      false,
    )
  })

  it('sets chevron position data attributes based on chevronPosition prop', () => {
    const { container } = renderAccordion({ chevronPosition: 'left' })
    expect(buttons()[0].getAttribute('data-chevron-position')).toBe('left')
    expect(
      container.querySelector('.mantine-Accordion-chevron')!.getAttribute('data-position'),
    ).toBe('left')
  })

  it('wraps controls in heading tags based on the order prop', () => {
    const { container } = renderAccordion({ order: 3 })
    expect(container.querySelectorAll('h3.mantine-Accordion-itemTitle')).toHaveLength(3)
  })

  it('does not wrap controls in heading tags when order is not set', () => {
    const { container } = renderAccordion()
    expect(container.querySelector('.mantine-Accordion-itemTitle')).toBe(null)
  })

  it('renders a custom chevron icon', () => {
    const { container } = renderAccordion({
      chevron: () => h('span', { 'data-testid': 'custom-chevron' }),
    })
    expect(container.querySelectorAll('[data-testid="custom-chevron"]')).toHaveLength(3)
  })

  it('removes the chevron when chevron is set to null', () => {
    const { container } = renderAccordion({ chevron: null })
    // The chevron keeps only an empty comment placeholder
    const chevron = container.querySelector('.mantine-Accordion-chevron')!
    expect(chevron.children).toHaveLength(0)
    expect(chevron.textContent).toBe('')
  })

  it('supports controlled state (multiple: true)', async () => {
    const spy = vi.fn()
    render(() =>
      h(
        Accordion,
        { multiple: true, value: ['item-1'], onChange: spy, transitionDuration: 0 },
        () => items().slice(0, 2),
      ),
    )

    await userEvent.click(buttons()[1])
    expect(spy).toHaveBeenCalledWith(['item-1', 'item-2'])

    spy.mockClear()
    await userEvent.click(buttons()[0])
    expect(spy).toHaveBeenCalledWith([])
  })

  it('does not collapse the open item when disableCollapse is set (uncontrolled, multiple: false)', async () => {
    const spy = vi.fn()
    renderAccordion({ defaultValue: 'item-1', disableCollapse: true, onChange: spy })

    expect(isVisible('test-item-1')).toBe(true)

    await userEvent.click(buttons()[0])
    expect(isVisible('test-item-1')).toBe(true)
    expect(spy).not.toHaveBeenCalled()
  })

  it('does not collapse the open item when disableCollapse is set (controlled, multiple: false)', async () => {
    const spy = vi.fn()
    renderAccordion({ value: 'item-1', disableCollapse: true, onChange: spy })

    expect(isVisible('test-item-1')).toBe(true)

    await userEvent.click(buttons()[0])
    expect(isVisible('test-item-1')).toBe(true)
    expect(spy).not.toHaveBeenCalled()
  })

  it('switches to a different item when disableCollapse is set (multiple: false)', async () => {
    const spy = vi.fn()
    renderAccordion({ defaultValue: 'item-1', disableCollapse: true, onChange: spy })

    await userEvent.click(buttons()[1])
    expect(spy).toHaveBeenCalledWith('item-2')
    expect(isVisible('test-item-2')).toBe(true)
    expect(isVisible('test-item-1')).toBe(false)
  })

  it('ignores disableCollapse in multiple mode', async () => {
    const spy = vi.fn()
    renderAccordion({
      multiple: true,
      defaultValue: ['item-1'],
      disableCollapse: true,
      onChange: spy,
    })

    expect(isVisible('test-item-1')).toBe(true)

    await userEvent.click(buttons()[0])
    expect(spy).toHaveBeenCalledWith([])
    expect(isVisible('test-item-1')).toBe(false)
  })

  it('exposes internal components as static properties', () => {
    expect(Accordion.Item).toBe(AccordionItem)
    expect(Accordion.Control).toBe(AccordionControl)
    expect(Accordion.Panel).toBe(AccordionPanel)
    expect(Accordion.Chevron).toBe(AccordionChevron)
  })

  it('adds variant classes to item and control elements', () => {
    const { container } = renderAccordion({ variant: 'contained' })

    expect(container.querySelector('.mantine-Accordion-item')!.className).toContain(
      'item--contained',
    )
    expect(buttons()[0].className).toContain('control--contained')
  })

  it('forwards compound classNames and styles to accordion parts', () => {
    const { container } = renderAccordion({}, [
      {
        classNames: {
          control: 'custom-control',
          chevron: 'custom-chevron',
          label: 'custom-label',
          icon: 'custom-icon',
        },
        styles: { label: { color: 'rgb(255, 0, 0)' } },
      },
    ])

    expect(container.querySelector('.custom-control')).not.toBe(null)
    expect(container.querySelector('.custom-chevron')).not.toBe(null)
    expect(container.querySelector('.custom-label')).not.toBe(null)
    expect(container.querySelector('.custom-icon')).not.toBe(null)
    expect(container.querySelector<HTMLElement>('.custom-label')!.style.color).toBe(
      'rgb(255, 0, 0)',
    )
  })

  it('Accordion: #chevron slot is used by every control, chevron prop wins', () => {
    const accordionItems = () => [
      h(AccordionItem, { value: 'item-1' }, () => [
        h(AccordionControl, null, () => 'Label 1'),
        h(AccordionPanel, null, () => 'Panel 1'),
      ]),
      h(AccordionItem, { value: 'item-2' }, () => [
        h(AccordionControl, null, () => 'Label 2'),
        h(AccordionPanel, null, () => 'Panel 2'),
      ]),
    ]

    const fromSlot = renderSlots(
      Accordion,
      { transitionDuration: 0 },
      { default: accordionItems, chevron: () => h('span', { class: 'slot-chevron' }, '+') },
    )
    expect(fromSlot.findAll('.slot-chevron')).toHaveLength(2)

    const both = renderSlots(
      Accordion,
      { transitionDuration: 0, chevron: h('span', { class: 'prop-chevron' }, '-') },
      { default: accordionItems, chevron: () => h('span', { class: 'slot-chevron' }, '+') },
    )
    expect(both.findAll('.prop-chevron')).toHaveLength(2)
    expect(both.find('.slot-chevron').exists()).toBe(false)
  })

  it('Accordion: chevron={null} still renders no chevron content', () => {
    const wrapper = renderSlots(
      Accordion,
      { transitionDuration: 0, chevron: null },
      {
        default: () => [
          h(AccordionItem, { value: 'item-1' }, () => [
            h(AccordionControl, null, () => 'Label 1'),
            h(AccordionPanel, null, () => 'Panel 1'),
          ]),
        ],
      },
    )
    expect(wrapper.find('.mantine-Accordion-chevron svg').exists()).toBe(false)
  })
})
