import { render, tests, userEvent } from '@mantine-vue-tests/core'
import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { Pill, PillGroup } from './index'

const defaultProps = { withRemoveButton: true }

/** Renders inside `MantineProvider` and returns the Vue Test Utils wrapper. */
function withProvider(component: any) {
  return render(() => component()).wrapper
}

const pill =
  (props: Record<string, any> = {}) =>
  () =>
    h(Pill, { ...defaultProps, ...props }, () => 'test-pill')

describe('@mantine-vue/core/Pill', () => {
  tests.itSupportsSystemProps({
    component: Pill,
    props: defaultProps,
    varsResolver: true,
    children: true,
    displayName: 'Pill',
    stylesApiSelectors: ['root', 'label', 'remove'],
  })

  it('renders remove button if withRemoveButton prop is true', async () => {
    const { container, rerender } = render(pill({ withRemoveButton: true }))
    expect(container.querySelector('.mantine-Pill-remove')).not.toBeNull()

    await rerender(pill({ withRemoveButton: false }))
    expect(container.querySelector('.mantine-Pill-remove')).toBeNull()
  })

  it('supports removeButtonProps', () => {
    const { container } = render(() =>
      h(Pill, { removeButtonProps: { 'data-test': true }, withRemoveButton: true }),
    )
    expect(container.querySelector('[data-test="true"]')).not.toBeNull()
  })

  it('supports onClick in removeButtonProps', async () => {
    const spy = vi.fn()
    const { container } = render(() =>
      h(Pill, { removeButtonProps: { onClick: spy }, withRemoveButton: true }),
    )
    await userEvent.click(container.querySelector('.mantine-Pill-remove')!)
    expect(spy).toHaveBeenCalled()
  })

  it('supports onMousedown in removeButtonProps', async () => {
    const spy = vi.fn()
    const { container } = render(() =>
      h(Pill, { removeButtonProps: { onMousedown: spy }, withRemoveButton: true }),
    )
    await userEvent.click(container.querySelector('.mantine-Pill-remove')!)
    expect(spy).toHaveBeenCalled()
  })

  it('sets data-with-remove attribute based on withRemoveButton prop', async () => {
    const { container, rerender } = render(pill({ withRemoveButton: true }))
    expect(container.querySelector('[data-with-remove]')).not.toBeNull()

    await rerender(pill({ withRemoveButton: false }))
    expect(container.querySelector('[data-with-remove]')).toBeNull()
  })

  it('renders content and supports remove button', async () => {
    const onRemove = vi.fn()
    const removeClick = vi.fn()
    const wrapper = withProvider(() =>
      h(
        Pill,
        {
          withRemoveButton: true,
          onRemove,
          removeButtonProps: { 'aria-label': 'Remove pill', onClick: removeClick },
        },
        () => 'Pill label',
      ),
    )

    expect(wrapper.text()).toContain('Pill label')
    expect(wrapper.find('button[aria-label="Remove pill"]').exists()).toBe(true)

    await wrapper.find('button').trigger('click')

    expect(onRemove).toHaveBeenCalledTimes(1)
    expect(removeClick).toHaveBeenCalledTimes(1)
  })

  it('Pill.Group provides size and disabled state to pills', () => {
    const wrapper = withProvider(() =>
      h(PillGroup, { size: 'lg', disabled: true }, () =>
        h(Pill, { withRemoveButton: true }, () => 'Grouped pill'),
      ),
    )
    const pill = wrapper.find('.mantine-Pill-root')

    expect(pill.attributes('data-size')).toBe('lg')
    expect(pill.attributes('data-disabled')).toBe('true')
    expect(wrapper.find('button').exists()).toBe(true)
  })

  it('exposes Mantine-like static group component', () => {
    expect(Pill.Group).toBe(PillGroup)
  })
})
