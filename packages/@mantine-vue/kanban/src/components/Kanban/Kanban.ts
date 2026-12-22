import { withStaticApi, type MantineComponentStaticProperties } from '@mantine-vue/core'
import KanbanActivityFeed from '../parts/KanbanActivityFeed.vue'
import KanbanBoard from '../parts/KanbanBoard.vue'
import KanbanBoardMenu from '../parts/KanbanBoardMenu.vue'
import KanbanFilters from '../parts/KanbanFilters.vue'
import KanbanGroupMenu from '../parts/KanbanGroupMenu.vue'
import KanbanHistoryControls from '../parts/KanbanHistoryControls.vue'
import KanbanSearch from '../parts/KanbanSearch.vue'
import KanbanSelectionBar from '../parts/KanbanSelectionBar.vue'
import KanbanSortMenu from '../parts/KanbanSortMenu.vue'
import KanbanToolbar from '../parts/KanbanToolbar.vue'
import KanbanViewMenu from '../parts/KanbanViewMenu.vue'
import KanbanComponent from './Kanban.vue'
import type { KanbanFactory, KanbanGenericSignature } from './Kanban.types'
import classes from './Kanban.module.css'

const parts = {
  Toolbar: KanbanToolbar,
  Board: KanbanBoard,
  SelectionBar: KanbanSelectionBar,
  Search: KanbanSearch,
  Filters: KanbanFilters,
  GroupMenu: KanbanGroupMenu,
  SortMenu: KanbanSortMenu,
  ViewMenu: KanbanViewMenu,
  HistoryControls: KanbanHistoryControls,
  BoardMenu: KanbanBoardMenu,
  ActivityFeed: KanbanActivityFeed,
}

export const Kanban = withStaticApi(KanbanComponent, {
  classes,
  ...parts,
}) as unknown as KanbanGenericSignature &
  MantineComponentStaticProperties<KanbanFactory> &
  typeof parts
