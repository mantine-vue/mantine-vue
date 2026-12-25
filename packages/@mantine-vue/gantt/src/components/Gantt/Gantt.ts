import { withStaticApi, type MantineComponentStaticProperties } from '@mantine-vue/core'
import GanttChart from '../parts/GanttChart.vue'
import GanttColumnsMenu from '../parts/GanttColumnsMenu.vue'
import GanttConflicts from '../parts/GanttConflicts.vue'
import GanttFilters from '../parts/GanttFilters.vue'
import GanttFullscreenButton from '../parts/GanttFullscreenButton.vue'
import GanttGroupMenu from '../parts/GanttGroupMenu.vue'
import GanttHistoryControls from '../parts/GanttHistoryControls.vue'
import GanttMoreMenu from '../parts/GanttMoreMenu.vue'
import GanttPlanMenu from '../parts/GanttPlanMenu.vue'
import GanttScenarioBar from '../parts/GanttScenarioBar.vue'
import GanttSearch from '../parts/GanttSearch.vue'
import GanttSelectionBar from '../parts/GanttSelectionBar.vue'
import GanttToolbar from '../parts/GanttToolbar.vue'
import GanttViewMenu from '../parts/GanttViewMenu.vue'
import GanttZoomControls from '../parts/GanttZoomControls.vue'
import GanttComponent from './Gantt.vue'
import type { GanttFactory, GanttGenericSignature } from './Gantt.types'
import classes from './Gantt.module.css'

const parts = {
  Toolbar: GanttToolbar,
  ScenarioBar: GanttScenarioBar,
  Chart: GanttChart,
  SelectionBar: GanttSelectionBar,
  Search: GanttSearch,
  Filters: GanttFilters,
  GroupMenu: GanttGroupMenu,
  ColumnsMenu: GanttColumnsMenu,
  ViewMenu: GanttViewMenu,
  ZoomControls: GanttZoomControls,
  HistoryControls: GanttHistoryControls,
  Conflicts: GanttConflicts,
  PlanMenu: GanttPlanMenu,
  FullscreenButton: GanttFullscreenButton,
  MoreMenu: GanttMoreMenu,
}

export const Gantt = withStaticApi(GanttComponent, {
  classes,
  ...parts,
}) as unknown as GanttGenericSignature &
  MantineComponentStaticProperties<GanttFactory> &
  typeof parts
