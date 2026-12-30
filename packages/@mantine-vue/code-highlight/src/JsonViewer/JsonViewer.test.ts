import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { h } from 'vue'
import { MantineProvider } from '@mantine-vue/core'
import { JsonViewer } from './index'

const wrappers: VueWrapper[] = []

function render(props: Record<string, any>) {
  const wrapper = mount(MantineProvider, {
    props: { env: 'test' },
    slots: { default: () => h(JsonViewer, props as any) },
    attachTo: document.body,
  })
  wrappers.push(wrapper)
  return wrapper
}

const sizes = (wrapper: VueWrapper) =>
  wrapper.findAll('.mantine-JsonViewer-size').map((node) => node.text())

afterEach(() => {
  wrappers.splice(0).forEach((wrapper) => wrapper.unmount())
})

describe('@mantine-vue/code-highlight/JsonViewer labels', () => {
  it('uses singular and plural size labels', () => {
    expect(sizes(render({ value: { a: [1] }, withSize: true }))).toEqual(['1 key', '1 item'])
    expect(sizes(render({ value: { a: [1, 2, 3], b: 1 }, withSize: true }))).toEqual([
      '2 keys',
      '3 items',
    ])
  })

  it('uses singular truncation labels when one key or item is hidden', () => {
    const wrapper = render({ value: { a: [1, 2], b: 3 }, maxDisplayLength: 1, allExpanded: true })
    expect(sizes(wrapper)).toEqual(['... 1 more item', '... 1 more key'])
  })

  it('formats size and truncation labels with the total and hidden counts respectively', () => {
    const wrapper = render({
      value: { a: [1, 2, 3], b: 4 },
      withSize: true,
      allExpanded: true,
      maxDisplayLength: 1,
      sizeLabel: (count: number, type: string) => `${type}: ${count}`,
      truncatedLabel: (count: number, type: string) => `${type} hidden: ${count}`,
    })
    expect(sizes(wrapper)).toEqual(['object: 2', 'array: 3', 'array hidden: 2', 'object hidden: 1'])
  })

  it('formats the size of each array group', () => {
    const wrapper = render({
      value: [1, 2, 3],
      withSize: true,
      groupArraysAfterLength: 2,
      sizeLabel: (count: number, type: string) => `${type}: ${count}`,
    })
    expect(sizes(wrapper)).toEqual(['array: 3', 'array: 2', 'array: 1'])
  })

  it('uses custom labels when expanding and collapsing strings', async () => {
    const wrapper = render({
      value: { s: 'This string is long enough to be collapsed' },
      collapseStringsAfterLength: 5,
      showMoreLabel: 'Mehr anzeigen',
      showLessLabel: 'Weniger anzeigen',
    })
    const button = (text: string) => wrapper.findAll('button').find((node) => node.text() === text)

    await button('Mehr anzeigen')!.trigger('click')
    await button('Weniger anzeigen')!.trigger('click')
    expect(button('Mehr anzeigen')).toBeDefined()
  })

  it('sets a separate accessible name for the copy-all button until copied', async () => {
    const wrapper = render({
      value: { a: 1 },
      withCopy: true,
      withCopyButton: true,
      copyLabel: 'Kopieren',
      copyAllAriaLabel: 'JSON kopieren',
      copiedLabel: 'Kopiert',
    })
    expect(wrapper.find('[data-jv-copy]').attributes('aria-label')).toBe('Kopieren')
    const button = wrapper.get('button[aria-label="JSON kopieren"]')
    await button.trigger('click')
    await flushPromises()
    expect(button.attributes('aria-label')).toBe('Kopiert')
  })

  it('derives the copy-all label from copyLabel by default', () => {
    const wrapper = render({ value: { a: 1 }, withCopyButton: true, copyLabel: 'Grab' })
    expect(wrapper.find('button[aria-label="Grab JSON"]').exists()).toBe(true)
  })
})
