import { describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { MantineProvider, Splitter, SplitterPane, type UseSplitterReturnValue } from '../../index'

function render(props: Record<string, any> = {}, panes = [50, 50]) {
  const splitterRef = ref<UseSplitterReturnValue | null>(null)
  const wrapper = mount({
    render: () =>
      h(MantineProvider, { env: 'test' }, () =>
        h(
          Splitter,
          { splitterRef, ...props },
          {
            default: () =>
              panes.map((size, index) =>
                h(SplitterPane, { defaultSize: size, min: 10 }, () => `Pane ${index + 1}`),
              ),
          },
        ),
      ),
  })
  return { wrapper, splitterRef }
}

describe('@mantine-vue/core Splitter', () => {
  it('renders pane content and one separator between every pair', () => {
    const { wrapper } = render({}, [33, 34, 33])
    expect(wrapper.text()).toContain('Pane 1')
    expect(wrapper.text()).toContain('Pane 3')
    expect(wrapper.findAll('[role="separator"]')).toHaveLength(2)
  })

  it('sets horizontal and vertical accessibility attributes', () => {
    const horizontal = render().wrapper.find('[role="separator"]')
    const vertical = render({ orientation: 'vertical' }).wrapper.find('[role="separator"]')
    expect(horizontal.attributes('aria-orientation')).toBe('horizontal')
    expect(horizontal.attributes('data-orientation')).toBe('horizontal')
    expect(vertical.attributes('aria-orientation')).toBe('vertical')
    expect(vertical.attributes('data-orientation')).toBe('vertical')
  })

  it('resets adjacent panes to their default ratio on double click', async () => {
    const { wrapper, splitterRef } = render({}, [20, 30, 50])
    splitterRef.value!.setSizes([10, 20, 70])
    await nextTick()
    await wrapper.findAll('[role="separator"]')[0].trigger('dblclick')
    expect(splitterRef.value!.sizes).toEqual([12, 18, 70])
  })

  it('does not reset when resetOnDoubleClick is false', async () => {
    const { wrapper, splitterRef } = render({ resetOnDoubleClick: false }, [20, 30, 50])
    splitterRef.value!.setSizes([10, 20, 70])
    await wrapper.findAll('[role="separator"]')[0].trigger('dblclick')
    expect(splitterRef.value!.sizes).toEqual([10, 20, 70])
  })

  it('supports keyboard resizing with regular and shifted steps', async () => {
    const onSizeChange = vi.fn()
    const { wrapper, splitterRef } = render({ step: 2, shiftStep: 8, onSizeChange })
    const separator = wrapper.find('[role="separator"]')
    await separator.trigger('keydown', { key: 'ArrowRight' })
    expect(splitterRef.value!.sizes).toEqual([52, 48])
    await separator.trigger('keydown', { key: 'ArrowLeft', shiftKey: true })
    expect(splitterRef.value!.sizes).toEqual([44, 56])
    expect(onSizeChange).toHaveBeenCalledTimes(2)
  })

  it('collapses and restores collapsible panes through the controller', async () => {
    const splitterRef = ref<UseSplitterReturnValue | null>(null)
    const onCollapseChange = vi.fn()
    mount({
      render: () =>
        h(MantineProvider, { env: 'test' }, () =>
          h(
            Splitter,
            { splitterRef, onCollapseChange },
            {
              default: () => [
                h(SplitterPane, { defaultSize: 40, collapsible: true }, () => 'A'),
                h(SplitterPane, { defaultSize: 60, min: 10 }, () => 'B'),
              ],
            },
          ),
        ),
    })

    splitterRef.value!.collapse(0)
    await nextTick()
    expect(splitterRef.value!.sizes).toEqual([0, 100])
    expect(splitterRef.value!.collapsed).toEqual([true, false])
    splitterRef.value!.expand(0)
    await nextTick()
    expect(splitterRef.value!.sizes).toEqual([40, 60])
    expect(onCollapseChange).toHaveBeenNthCalledWith(1, 0, true)
    expect(onCollapseChange).toHaveBeenNthCalledWith(2, 0, false)
  })

  it('merges per-handle styles and props and overrides thumb visibility independently', async () => {
    const onKeydown = vi.fn()
    const onDblclick = vi.fn()
    const { wrapper } = render(
      {
        withHandle: false,
        classNames: { handle: 'shared-handle' },
        styles: { handle: { color: 'red' } },
        getHandleProps: (index: number) => ({
          class: `handle-${index}`,
          style: { backgroundColor: 'blue' },
          mod: { locked: index === 0 },
          withHandle: index === 1,
          disabled: index === 0,
          tabindex: 2,
          'aria-label': `Resize pane ${index + 1}`,
          onKeydown,
          onDblclick,
        }),
      },
      [20, 30, 50],
    )

    const [first, second] = wrapper.findAll('[role="separator"]')
    expect(first.classes()).toEqual(expect.arrayContaining(['shared-handle', 'handle-0']))
    expect(first.attributes('style')).toContain('color: red')
    expect(first.attributes('style')).toContain('background-color: blue')
    expect(first.attributes('data-locked')).toBeDefined()
    expect(first.attributes('data-disabled')).toBeDefined()
    expect(first.attributes('aria-disabled')).toBe('true')
    expect(first.attributes('aria-label')).toBe('Resize pane 1')
    expect(first.attributes('tabindex')).toBe('-1')
    expect(first.attributes('data-index')).toBe('0')
    expect(first.element.children).toHaveLength(0)
    expect(second.attributes('data-index')).toBe('1')
    expect(second.attributes('tabindex')).toBe('2')
    expect(second.element.children).toHaveLength(1)

    await first.trigger('keydown', { key: 'ArrowRight' })
    expect(first.attributes('aria-valuenow')).toBe('20')
    await second.trigger('keydown', { key: 'ArrowRight' })
    expect(wrapper.findAll('[role="separator"]')[1].attributes('aria-valuenow')).toBe('31')
    expect(onKeydown).toHaveBeenCalledTimes(2)
    await wrapper.findAll('[role="separator"]')[1].trigger('dblclick')
    expect(wrapper.findAll('[role="separator"]')[1].attributes('aria-valuenow')).toBe('30')
    expect(onDblclick).toHaveBeenCalledTimes(1)
  })

  it('uses the root thumb visibility unless a handle overrides it', () => {
    const withRoot = render({ getHandleProps: () => ({}) }).wrapper
    expect(withRoot.find('[role="separator"]').element.children).toHaveLength(1)
    const overridden = render({ getHandleProps: () => ({ withHandle: false }) }).wrapper
    expect(overridden.find('[role="separator"]').element.children).toHaveLength(0)
  })

  it('preserves keyed pane content when an earlier pane is removed', async () => {
    const panes = ref(['first', 'second', 'transcript'])
    const wrapper = mount({
      render: () =>
        h(MantineProvider, { env: 'test' }, () =>
          h(
            Splitter,
            { sizes: panes.value.length === 3 ? [20, 30, 50] : [40, 60] },
            {
              default: () =>
                panes.value.map((key) =>
                  h(SplitterPane, { key, defaultSize: 30 }, () =>
                    key === 'transcript' ? h('input', { 'aria-label': 'Transcript' }) : key,
                  ),
                ),
            },
          ),
        ),
    })

    const transcript = wrapper.find('input').element as HTMLInputElement
    transcript.value = 'Updated transcript'
    panes.value = ['second', 'transcript']
    await nextTick()

    expect(wrapper.find('input').element).toBe(transcript)
    expect(transcript.value).toBe('Updated transcript')
  })
})
