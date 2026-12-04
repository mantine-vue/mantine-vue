import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick, type Component } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { MantineProvider } from '@mantine-vue/core'
import { ResourcesSchedule, ResourcesWeekView } from '../index'

const resources = [
  { id: 'a', label: 'Room A' },
  { id: 0, label: 'Room B' },
]

const defaultProps = {
  layout: 'days',
  date: '2026-10-28',
  resources,
}

function render(component: Component, props: Record<string, unknown>) {
  return mount(
    defineComponent({
      setup: () => () => h(MantineProvider, null, () => h(component, props)),
    }),
    { attachTo: document.body },
  )
}

const cells = (wrapper: ReturnType<typeof render>) =>
  wrapper.findAll('.mantine-ResourcesWeekView-resourcesWeekViewCell')

describe('@mantine-vue/schedule ResourcesWeekView days layout', () => {
  it('renders a cross-month week with one cell per day and no time axis', () => {
    const wrapper = render(ResourcesWeekView, defaultProps)

    expect(cells(wrapper)).toHaveLength(14)
    expect(wrapper.text()).toContain('Mon 26')
    expect(wrapper.text()).toContain('Sun 1')
    expect(wrapper.find('button[aria-label="Room A November 1, 2026"]').exists()).toBe(true)
    expect(wrapper.find('.mantine-ResourcesWeekView-resourcesWeekViewTimeLabelsRow').exists()).toBe(
      false,
    )
    expect(wrapper.find('[data-layout="days"]').exists()).toBe(true)
    wrapper.unmount()
  })

  it('keeps the time layout by default', () => {
    const wrapper = render(ResourcesWeekView, { date: '2026-10-28', resources })

    expect(wrapper.find('[data-layout="time"]').exists()).toBe(true)
    expect(cells(wrapper)).toHaveLength(0)
    wrapper.unmount()
  })

  it('hides weekend days when withWeekendDays is false', () => {
    const wrapper = render(ResourcesWeekView, { ...defaultProps, withWeekendDays: false })

    expect(cells(wrapper)).toHaveLength(10)
    expect(wrapper.text()).not.toContain('Sun 1')
    wrapper.unmount()
  })

  it('navigates by weeks and highlights today with getCurrentTime', async () => {
    const onDateChange = vi.fn()
    const wrapper = render(ResourcesWeekView, {
      ...defaultProps,
      onDateChange,
      getCurrentTime: () => '2026-11-01 23:00:00',
    })

    await wrapper.find('button[aria-label="Previous"]').trigger('click')
    expect(onDateChange).toHaveBeenCalled()
    const previous = String(onDateChange.mock.lastCall![0]).slice(0, 10)
    expect(previous >= '2026-10-19' && previous < '2026-10-26').toBe(true)

    await wrapper.find('button[aria-label="Next"]').trigger('click')
    const next = String(onDateChange.mock.lastCall![0]).slice(0, 10)
    expect(next >= '2026-11-02' && next < '2026-11-09').toBe(true)

    expect(wrapper.find('[data-today]').text()).toBe('Sun 1')
    wrapper.unmount()
  })

  it('passes visible week boundaries to custom labels', () => {
    const wrapper = render(ResourcesWeekView, {
      ...defaultProps,
      withWeekendDays: false,
      renderWeekLabel: ({ weekStart, weekEnd }: any) => `${weekStart} / ${weekEnd}`,
    })

    expect(wrapper.text()).toContain('2026-10-26 / 2026-10-30')
    wrapper.unmount()
  })

  it('expands recurring events on both sides of a month boundary', () => {
    const wrapper = render(ResourcesWeekView, {
      ...defaultProps,
      events: [
        {
          id: 'daily',
          title: 'Daily',
          resourceId: 'a',
          start: '2026-10-30 09:00:00',
          end: '2026-10-30 10:00:00',
          recurrence: { rrule: 'FREQ=DAILY;COUNT=4' },
        },
      ],
    })

    const rendered = wrapper.findAll('button').filter((button) => button.text().includes('Daily'))
    expect(rendered.length).toBe(3)
    wrapper.unmount()
  })

  it('forwards renderers and day clicks with numeric resource ids', async () => {
    const onDayClick = vi.fn()
    const onTimeSlotClick = vi.fn()
    const wrapper = render(ResourcesWeekView, {
      ...defaultProps,
      groups: [{ id: 'floor', label: 'Floor', resourceIds: [0, 'a'] }],
      renderGroupLabel: (group: any) => `${group.label} custom`,
      renderResourceLabel: (resource: any) => `Custom ${resource.label}`,
      onDayClick,
      onTimeSlotClick,
    })

    expect(wrapper.text()).toContain('Floor custom')
    expect(wrapper.text()).toContain('Custom Room B')
    await wrapper.find('button[aria-label="Room B November 1, 2026"]').trigger('click')
    expect(onDayClick).toHaveBeenCalledWith(
      expect.objectContaining({ date: '2026-11-01', resourceId: 0 }),
    )
    expect(onTimeSlotClick).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('applies the day width variable', () => {
    const wrapper = render(ResourcesWeekView, { ...defaultProps, dayWidth: 150 })
    const root = wrapper.find('.mantine-ResourcesWeekView-resourcesWeekView')

    expect(root.attributes('style')).toContain('--resources-week-view-day-width: 150px')
    wrapper.unmount()
  })
})

describe('@mantine-vue/schedule ResourcesSchedule week days layout', () => {
  it('forwards top-level day clicks from the week view', async () => {
    const onDayClick = vi.fn()
    const wrapper = render(ResourcesSchedule, {
      resources: [{ id: 'room-a', label: 'Room A' }],
      defaultDate: '2026-10-28',
      defaultView: 'week',
      weekViewProps: { layout: 'days', withWeekendDays: false },
      onDayClick,
    })

    await wrapper.find('button[aria-label="Room A October 30, 2026"]').trigger('click')
    await nextTick()
    expect(onDayClick).toHaveBeenCalledWith(
      expect.objectContaining({ date: '2026-10-30', resourceId: 'room-a' }),
    )
    wrapper.unmount()
  })
})
