import { describe } from 'vitest'
import { tests } from '@mantine-vue-tests/core'
import { Calendar, DatePicker, Day, Month } from '../index'

describe('@mantine-vue/dates conditional slots', () => {
  const date = '2026-07-15'
  const slots = ['renderDay', 'day']

  tests.itSupportsConditionalSlots({ component: Calendar, props: { date }, slots }, 'Calendar')
  tests.itSupportsConditionalSlots({ component: DatePicker, props: { date }, slots }, 'DatePicker')
  tests.itSupportsConditionalSlots({ component: Month, props: { month: date }, slots }, 'Month')
  tests.itSupportsConditionalSlots({ component: Day, props: { date }, slots }, 'Day')
})
