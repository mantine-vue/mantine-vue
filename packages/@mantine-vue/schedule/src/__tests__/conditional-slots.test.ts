import { describe } from 'vitest'
import { tests } from '@mantine-vue-tests/core'
import { DayView, MobileMonthView, MonthView, Schedule, WeekView } from '../index'

describe('@mantine-vue/schedule conditional slots', () => {
  const props = {
    date: '2026-07-15',
    events: [
      {
        id: 1,
        title: 'Planning',
        start: '2026-07-15 09:00:00',
        end: '2026-07-15 10:00:00',
        color: 'blue',
      },
    ],
  }
  const slots = ['event', 'eventBody']

  tests.itSupportsConditionalSlots({ component: DayView, props, slots }, 'DayView')
  tests.itSupportsConditionalSlots({ component: MonthView, props, slots }, 'MonthView')
  tests.itSupportsConditionalSlots(
    {
      component: WeekView,
      props: { ...props, withWeekNumber: true },
      slots: [...slots, 'weekLabel'],
    },
    'WeekView',
  )
  tests.itSupportsConditionalSlots({ component: Schedule, props, slots }, 'Schedule')
  tests.itSupportsConditionalSlots(
    {
      component: MobileMonthView,
      props: { ...props, selectedDate: props.date },
      slots: ['header', 'event'],
    },
    'MobileMonthView',
  )
})
