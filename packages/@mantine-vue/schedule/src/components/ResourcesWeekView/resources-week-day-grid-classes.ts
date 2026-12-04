import monthClasses from '../ResourcesMonthView/ResourcesMonthView.module.css'
import classes from './ResourcesWeekDayGrid.module.css'
import weekClasses from './ResourcesWeekView.module.css'

/** `ResourcesMonthView` selectors rendered by `ResourcesWeekView layout="days"`, mapped to week selectors. */
export const resourcesWeekDayGridSelectors: Record<string, string> = {
  resourcesMonthView: 'resourcesWeekView',
  resourcesMonthViewRoot: 'resourcesWeekViewRoot',
  resourcesMonthViewScrollArea: 'resourcesWeekViewScrollArea',
  resourcesMonthViewDayLabelsRow: 'resourcesWeekViewDayLabelsRow',
  resourcesMonthViewCorner: 'resourcesWeekViewCorner',
  resourcesMonthViewDayLabel: 'resourcesWeekViewDayLabel',
  resourcesMonthViewDayLabelWeekday: 'resourcesWeekViewDayLabelWeekday',
  resourcesMonthViewDayLabelNumber: 'resourcesWeekViewDayLabelWeekday',
  resourcesMonthViewRow: 'resourcesWeekViewRow',
  resourcesMonthViewResourceLabel: 'resourcesWeekViewResourceLabel',
  resourcesMonthViewRowSlots: 'resourcesWeekViewRowSlots',
  resourcesMonthViewCell: 'resourcesWeekViewCell',
  resourcesMonthViewEventWrapper: 'resourcesWeekViewEventWrapper',
  resourcesMonthViewResizeHandle: 'resourcesWeekViewResizeHandle',
  resourcesMonthViewInner: 'resourcesWeekViewInner',
  resourcesMonthViewGroupColumn: 'resourcesWeekViewGroupColumn',
  resourcesMonthViewGroupColumnEmpty: 'resourcesWeekViewGroupColumnEmpty',
}

export function getResourcesWeekDayGridSelector(selector: string) {
  return resourcesWeekDayGridSelectors[selector] ?? selector
}

/** Classes of the days layout: each week selector combines the month and week classes. */
export const resourcesWeekDayGridClasses: Record<string, string> = Object.fromEntries(
  Object.entries(resourcesWeekDayGridSelectors)
    .filter(([selector]) => selector !== 'resourcesMonthViewDayLabelNumber')
    .map(([monthSelector, weekSelector]) => [
      weekSelector,
      [
        (monthClasses as Record<string, string>)[monthSelector],
        (weekClasses as Record<string, string>)[weekSelector],
        monthSelector === 'resourcesMonthView' ? classes.resourcesWeekView : undefined,
      ]
        .filter(Boolean)
        .join(' '),
    ]),
)
