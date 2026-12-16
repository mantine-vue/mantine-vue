import { factory } from '../../../core'
import TabsListComponent from './TabsList.vue'
import type { TabsListFactory } from './TabsList.types'
import classes from '../Tabs.module.css'

export const TabsList = factory<TabsListFactory>(TabsListComponent, {
  classes,
})

export type {
  TabsListFactory,
  TabsListOwnProps,
  TabsListProps,
  TabsListSlots,
  TabsListStylesNames,
} from './TabsList.types'
