<script setup lang="ts">
import { computed } from 'vue'
import type { GanttAction } from '../../actions'
import { useGanttContext } from '../../Gantt.context'
import type { GanttFeatures, GanttPanel, GanttViewState } from '../../types'
import GanttToolbarMenu from './GanttToolbarMenu.vue'

defineOptions({ name: 'GanttViewMenu' })

const { controller, labels } = useGanttContext()
const { view } = controller

const FEATURES = [
  'dependencies',
  'critical',
  'slack',
  'baseline',
  'progressLine',
  'deadlines',
  'indicators',
  'rollups',
  'labels',
  'nonWorkingTime',
] as const satisfies (keyof GanttFeatures)[]

const createOption = <K extends 'layout' | 'panel'>(
  name: K,
  value: GanttViewState[K],
  label: string,
): GanttAction => ({
  id: `${name}:${value}`,
  label,
  checked: () => view[name] === value,
  run: () => {
    view[name] = value
  },
})

const items = computed<(GanttAction | string)[]>(() => [
  ...FEATURES.map((name) => ({
    id: `feature:${name}`,
    label: labels.value.features[name],
    checked: () => view.features[name],
    run: () => {
      view.features = { ...view.features, [name]: !view.features[name] }
    },
  })),
  {
    id: 'hideNonWorkingTime',
    label: labels.value.hideNonWorkingTime,
    checked: () => view.hideNonWorkingTime,
    run: () => {
      view.hideNonWorkingTime = !view.hideNonWorkingTime
    },
  },
  'divider',
  {
    id: 'layout',
    label: labels.value.layout,
    icon: 'columns',
    children: () =>
      (['split', 'grid', 'timeline'] as const).map((value) =>
        createOption('layout', value, labels.value.layouts[value]),
      ),
  },
  {
    id: 'panel',
    label: labels.value.panel,
    icon: 'chart',
    enabled: () => view.layout !== 'grid',
    children: () =>
      (['none', 'histogram', 'utilization', 's-curve'] as GanttPanel[]).map((value) =>
        createOption('panel', value, labels.value.panels[value]),
      ),
  },
])
</script>

<template>
  <GanttToolbarMenu icon="view" :label="labels.view" :items="items" keep-open />
</template>
