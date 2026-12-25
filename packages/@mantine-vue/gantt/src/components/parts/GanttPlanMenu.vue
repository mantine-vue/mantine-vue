<script setup lang="ts">
import { computed } from 'vue'
import type { GanttAction } from '../../actions'
import { useGanttContext } from '../../Gantt.context'
import GanttToolbarMenu from './GanttToolbarMenu.vue'

defineOptions({ name: 'GanttPlanMenu' })

const { controller, config, labels, ui } = useGanttContext()
const { view } = controller

const canSchedule = computed(
  () => config.value.editable && !controller.readOnly.value && controller.can('task:schedule'),
)
const canSave = computed(() => !controller.readOnly.value && controller.can('baseline:edit'))

async function level(withinSlack: boolean) {
  const { count, result } = await controller.levelResources({ withinSlack })

  if (!result || result.ok) {
    ui.notify({ status: count > 0 ? 'success' : 'info', message: labels.value.leveled(count) })
  }
}

const items = computed<(GanttAction | string)[]>(() => [
  {
    id: 'baselines',
    label: labels.value.baselines,
    icon: 'baseline',
    visible: () => canSave.value || controller.data.value.baselines.length > 0,
    children: () => [
      ...(canSave.value
        ? [
            {
              id: 'baseline:save',
              label: labels.value.saveBaseline,
              icon: 'plus' as const,
              run: () => controller.saveBaseline(),
            },
          ]
        : []),
      ...[{ id: null, name: labels.value.noBaseline }, ...controller.data.value.baselines].map(
        ({ id, name }) => ({
          id: `baseline:${id ?? 'none'}`,
          label: name,
          checked: () => view.baselineId === id,
          run: () => {
            view.baselineId = id
          },
        }),
      ),
      ...(canSave.value && controller.data.value.baselines.some(({ id }) => id === view.baselineId)
        ? [
            {
              id: 'baseline:delete',
              label: labels.value.deleteBaseline,
              icon: 'trash' as const,
              color: 'red',
              run: () => controller.deleteBaseline(view.baselineId!),
            },
          ]
        : []),
    ],
  },
  {
    id: 'scenarios',
    label: labels.value.scenarios,
    icon: 'scenario',
    visible: () => canSchedule.value,
    children: () => [
      {
        id: 'scenario:new',
        label: labels.value.newScenario,
        icon: 'plus',
        run: () => void controller.createScenario(),
      },
      ...[{ id: null, name: labels.value.livePlan }, ...controller.scenarios.value].map(
        ({ id, name }) => ({
          id: `scenario:${id ?? 'live'}`,
          label: name,
          checked: () => (controller.activeScenario.value?.id ?? null) === id,
          run: () => controller.openScenario(id),
        }),
      ),
    ],
  },
  {
    id: 'leveling',
    label: labels.value.leveling,
    icon: 'level',
    visible: () => canSchedule.value && controller.data.value.resources.length > 0,
    children: () => [
      {
        id: 'leveling:all',
        label: labels.value.levelResources,
        run: () => level(false),
      },
      {
        id: 'leveling:slack',
        label: labels.value.levelWithinSlack,
        run: () => level(true),
      },
      {
        id: 'leveling:clear',
        label: labels.value.clearLeveling,
        enabled: () => controller.data.value.tasks.some(({ levelingDelay }) => levelingDelay),
        run: () => controller.clearLeveling(),
      },
    ],
  },
])
</script>

<template>
  <GanttToolbarMenu icon="scenario" :label="labels.plan" :items="items" />
</template>
