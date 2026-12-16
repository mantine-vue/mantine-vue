import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { getByRole, getByText, render, tests, userEvent } from '@mantine-vue-tests/core'
import { NavLink } from './NavLink'

const defaultProps = {
  href: '#test-link',
  leftSection: '$',
  label: 'label',
}

const dropdown = () => h('div', 'test-dropdown')
const link = () => getByRole('link')

/** Renders inside `MantineProvider` and returns the Vue Test Utils wrapper. */
function withProvider(component: () => any) {
  return render(component).wrapper
}

describe('@mantine-vue/core/NavLink', () => {
  tests.itSupportsSystemProps({
    component: NavLink,
    props: defaultProps,
    slots: { default: () => 'test' },
    varsResolver: true,
    polymorphic: true,
    children: true,
    displayName: 'NavLink',
    stylesApiSelectors: ['root', 'body', 'chevron', 'children', 'description', 'label', 'section'],
  })

  it('supports onClick handler (with children)', async () => {
    const spy = vi.fn()
    render(() =>
      h(NavLink, { ...defaultProps, onClick: spy }, () => [
        h(NavLink, { ...defaultProps, href: undefined, component: 'button' }),
        h(NavLink, { ...defaultProps, href: undefined, component: 'button' }),
      ]),
    )
    await userEvent.click(link())
    expect(spy).toHaveBeenCalled()
  })

  it('sets correct data-expanded attribute on link (uncontrolled)', async () => {
    render(() => h(NavLink, defaultProps, dropdown))

    expect(link().hasAttribute('data-expanded')).toBe(false)
    await userEvent.click(link())
    expect(link().hasAttribute('data-expanded')).toBe(true)
  })

  it('sets correct data-expanded attribute on link (uncontrolled) when onClick is provided', async () => {
    render(() => h(NavLink, { ...defaultProps, onClick: () => {} }, dropdown))

    expect(link().hasAttribute('data-expanded')).toBe(false)
    await userEvent.click(link())
    expect(link().hasAttribute('data-expanded')).toBe(true)
  })

  it('sets correct data-expanded attribute on link based on defaultOpened prop (uncontrolled)', () => {
    render(() => h(NavLink, { ...defaultProps, defaultOpened: true }, dropdown))
    expect(link().hasAttribute('data-expanded')).toBe(true)
  })

  it('sets correct data-expanded attribute on link based on opened prop (controlled)', () => {
    render(() => h(NavLink, { ...defaultProps, opened: true }, dropdown))
    expect(link().hasAttribute('data-expanded')).toBe(true)
  })

  it('sets aria-expanded on link with children (uncontrolled)', async () => {
    render(() => h(NavLink, defaultProps, dropdown))

    expect(link().getAttribute('aria-expanded')).toBe('false')
    await userEvent.click(link())
    expect(link().getAttribute('aria-expanded')).toBe('true')
  })

  it('sets aria-expanded on link with children based on opened prop (controlled)', () => {
    render(() => h(NavLink, { ...defaultProps, opened: true }, dropdown))
    expect(link().getAttribute('aria-expanded')).toBe('true')
  })

  it('connects link with children to its collapse with aria-controls', () => {
    render(() => h(NavLink, { ...defaultProps, opened: true }, dropdown))
    const controls = link().getAttribute('aria-controls')
    expect(controls).toBeTruthy()
    expect(document.getElementById(controls!)!.contains(getByText('test-dropdown'))).toBe(true)
  })

  it('does not set aria-expanded on link without children', () => {
    render(() => h(NavLink, { href: '#test-link', label: 'label' }))
    expect(link().hasAttribute('aria-expanded')).toBe(false)
    expect(link().hasAttribute('aria-controls')).toBe(false)
  })

  it('renders given leftSection', () => {
    render(() => h(NavLink, { ...defaultProps, leftSection: 'test-leftSection' }))
    expect(getByText('test-leftSection')).toBeTruthy()
  })

  it('renders given description', () => {
    render(() => h(NavLink, { ...defaultProps, description: 'test-description' }))
    expect(getByText('test-description')).toBeTruthy()
  })

  it('renders given rightSection (without children)', () => {
    render(() => h(NavLink, { ...defaultProps, rightSection: 'test-right-section' }))
    expect(getByText('test-right-section')).toBeTruthy()
  })

  it('renders given rightSection (with children)', () => {
    render(() => h(NavLink, { ...defaultProps, rightSection: 'test-right-section' }, dropdown))
    expect(getByText('test-right-section')).toBeTruthy()
  })

  it('adds data-rotate attribute to rightSection when collapse is opened', async () => {
    render(() =>
      h(
        NavLink,
        { ...defaultProps, rightSection: 'test-right-section', defaultOpened: true },
        dropdown,
      ),
    )
    expect(getByText('test-right-section').hasAttribute('data-rotate')).toBe(true)
    await userEvent.click(link())
    expect(getByText('test-right-section').hasAttribute('data-rotate')).toBe(false)
  })

  it('does not add data-rotate attribute to rightSection if disableRightSectionRotation is set', async () => {
    render(() =>
      h(
        NavLink,
        {
          ...defaultProps,
          rightSection: 'test-right-section',
          defaultOpened: true,
          disableRightSectionRotation: true,
        },
        dropdown,
      ),
    )
    expect(getByText('test-right-section').hasAttribute('data-rotate')).toBe(false)
    await userEvent.click(link())
    expect(getByText('test-right-section').hasAttribute('data-rotate')).toBe(false)
  })

  it('renders label, description and sections', () => {
    const wrapper = withProvider(() =>
      h(NavLink, {
        label: 'Dashboard',
        description: 'Overview',
        leftSection: () => h('span', { class: 'left-section' }, 'L'),
        rightSection: () => h('span', { class: 'right-section' }, 'R'),
        active: true,
      }),
    )

    expect(wrapper.text()).toContain('Dashboard')
    expect(wrapper.text()).toContain('Overview')
    expect(wrapper.find('.left-section').exists()).toBe(true)
    expect(wrapper.find('.right-section').exists()).toBe(true)
    expect(wrapper.find('.mantine-NavLink-root').attributes('data-active')).toBe('true')
  })
  it('does not render a chevron when there are no children', () => {
    const wrapper = withProvider(() => h(NavLink, { label: 'Dashboard' }))

    expect(wrapper.find('.mantine-NavLink-chevron').exists()).toBe(false)
    expect(wrapper.find('.mantine-NavLink-children').exists()).toBe(false)
  })
  it('calls a forwarded click handler exactly once', async () => {
    const onClick = vi.fn()
    const wrapper = withProvider(() => h(NavLink, { label: 'Link', onClick }))

    await wrapper.find('.mantine-NavLink-root').trigger('click')

    expect(onClick).toHaveBeenCalledTimes(1)
  })
  it('toggles nested children with Space key', async () => {
    const onChange = vi.fn()
    const wrapper = withProvider(() =>
      h(NavLink, { label: 'Parent', 'onUpdate:opened': onChange }, () =>
        h(NavLink, { label: 'Child' }),
      ),
    )

    await wrapper.find('.mantine-NavLink-root').trigger('keydown', { code: 'Space' })

    expect(onChange).toHaveBeenLastCalledWith(true)
    expect(wrapper.text()).toContain('Child')
  })
  it('supports disabled and noWrap states', () => {
    const wrapper = withProvider(() =>
      h(NavLink, { label: 'Disabled', disabled: true, noWrap: true, description: 'Description' }),
    )

    expect(wrapper.find('.mantine-NavLink-root').attributes('data-disabled')).toBe('true')
    expect(wrapper.find('.mantine-NavLink-body').attributes('data-no-wrap')).toBe('true')
  })
})
