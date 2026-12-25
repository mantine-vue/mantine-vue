<script setup lang="ts">
import { computed } from 'vue'
import { Button } from '@mantine-vue/core'
import { DAY } from '../../core/date'
import { useGanttContext } from '../../Gantt.context'
import GanttActionIcon from './GanttActionIcon.vue'

defineOptions({ name: 'GanttScenarioBar' })

const { controller, labels, getStyles } = useGanttContext()

const scenario = computed(() => controller.activeScenario.value)

/** What the scenario changes, compared with the plan. */
const differences = computed(() => {
  if (!scenario.value) {
    return []
  }

  const { format } = controller.columnContext.value
  const live = controller.getMetrics(null)
  const current = controller.getMetrics(scenario.value.id)
  const sign = (value: number, text: string) => `${value > 0 ? '+' : value < 0 ? '−' : '±'}${text}`
  const days = Math.round(((current.end ?? 0) - (live.end ?? 0)) / DAY)
  const cost = current.cost - live.cost
  const conflicts = current.conflictCount - live.conflictCount

  return [
    {
      label: labels.value.projectEnd,
      value: `${current.end === null ? '–' : format.endDate(current.end)} (${sign(days, `${Math.abs(days)}${labels.value.unitSuffixes.day}`)})`,
      isWorse: days > 0,
    },
    {
      label: labels.value.columns.cost,
      value: `${format.currency(current.cost)} (${sign(cost, format.currency(Math.abs(cost)))})`,
      isWorse: cost > 0,
    },
    {
      label: labels.value.conflicts,
      value: `${current.conflictCount} (${sign(conflicts, String(Math.abs(conflicts)))})`,
      isWorse: conflicts > 0,
    },
  ]
})
</script>

<template>
  <div v-if="scenario" v-bind="getStyles('scenarioBar')" role="status">
    <GanttActionIcon icon="scenario" />
    <span v-bind="getStyles('scenarioText')">{{ labels.scenarioActive(scenario.name) }}</span>
    <span
      v-for="item in differences"
      :key="item.label"
      v-bind="getStyles('scenarioMetric')"
      :data-worse="item.isWorse || undefined"
    >
      {{ item.label }}: <strong>{{ item.value }}</strong>
    </span>
    <span v-bind="getStyles('scenarioActions')">
      <Button size="compact-sm" @click="controller.applyScenario(scenario.id)">
        {{ labels.applyScenario }}
      </Button>
      <Button variant="default" size="compact-sm" @click="controller.openScenario(null)">
        {{ labels.leaveScenario }}
      </Button>
      <Button
        variant="subtle"
        color="red"
        size="compact-sm"
        @click="controller.deleteScenario(scenario.id)"
      >
        {{ labels.deleteScenario }}
      </Button>
    </span>
  </div>
</template>
