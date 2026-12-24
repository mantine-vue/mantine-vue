<script setup lang="ts">
import { computed, ref } from 'vue'
import { Button, Popover } from '@mantine-vue/core'
import type { GanttConflictResolution } from '../../core/conflicts'
import { getResourceCalendar, isOverallocated } from '../../core/resources'
import { useGanttContext } from '../../Gantt.context'
import type { GanttConflict } from '../../types'
import GanttToolbarButton from './GanttToolbarButton.vue'

defineOptions({ name: 'GanttConflicts' })

const { controller, config, labels, ui, getStyles } = useGanttContext()

const LIMIT = 50

const opened = ref(false)

const groups = computed(() => {
  const grouped = new Map<string, GanttConflict[]>()
  for (const conflict of controller.conflicts.value) {
    const key = conflict.type === 'overallocation' ? `resource:${conflict.resourceId}` : conflict.id
    const group = grouped.get(key)
    if (group) group.push(conflict)
    else grouped.set(key, [conflict])
  }
  return [...grouped.values()]
})

function getLoad(resourceId: string) {
  const { getResource, format } = controller.columnContext.value
  const resource = getResource(resourceId)
  if (!resource) return

  const calendar = getResourceCalendar(
    controller.state.value.registry,
    resource,
    controller.project.value.calendarId,
  )
  const periods = controller.resourceUsage.value
    .get(resourceId)
    ?.filter((item) => isOverallocated(item) && calendar.between(item.start, item.end) > 0)
  if (!periods?.length) return

  const peak = periods.reduce((highest, item) => (item.units > highest.units ? item : highest))
  return {
    range: format.range(peak.start, peak.end),
    allocation: labels.value.peakAllocation(
      `${format.number(peak.units)}%`,
      `${format.number(peak.capacity)}%`,
    ),
  }
}

const items = computed(() =>
  groups.value.slice(0, LIMIT).map((group) => {
    const conflict = group[0]
    const dependency = conflict.dependencyId
      ? controller.getDependency(conflict.dependencyId)
      : undefined
    const other = conflict.resourceId
      ? controller.columnContext.value.getResource(conflict.resourceId)?.name
      : dependency
        ? controller.getTask(dependency.from)?.name
        : ''
    const task = conflict.taskId ? controller.getTask(conflict.taskId)?.name : ''

    return {
      conflict,
      load:
        conflict.resourceId && conflict.type === 'overallocation'
          ? getLoad(conflict.resourceId)
          : undefined,
      taskIds: group.flatMap((item) => (item.taskId ? [item.taskId] : [])),
      message: labels.value.conflictMessages[conflict.type](task ?? '', other ?? ''),
      resolutions:
        config.value.editable && !controller.readOnly.value
          ? controller.getResolutions(conflict)
          : [],
    }
  }),
)

async function resolve(conflict: GanttConflict, resolution: GanttConflictResolution) {
  await controller.resolveConflict(conflict, resolution)

  if (groups.value.length === 0) {
    ui.announce(labels.value.noConflicts)
  }
}

function show(id: string) {
  opened.value = false
  ui.actions.scrollToTask(id)
}
</script>

<template>
  <Popover
    v-model:opened="opened"
    position="bottom-end"
    shadow="md"
    width="min(360px, calc(100vw - 24px))"
    trap-focus
  >
    <Popover.Target>
      <GanttToolbarButton
        icon="alert"
        :label="labels.conflicts"
        :value="groups.length || null"
        :color="groups.length > 0 ? 'orange' : 'gray'"
        @click="opened = !opened"
      />
    </Popover.Target>
    <Popover.Dropdown :aria-label="labels.conflicts">
      <p v-if="items.length === 0" v-bind="getStyles('hint')">{{ labels.noConflicts }}</p>
      <ul v-else v-bind="getStyles('conflicts')">
        <li
          v-for="{ conflict, message, load, taskIds, resolutions } in items"
          :key="conflict.id"
          v-bind="getStyles('conflict')"
        >
          <strong>{{ message }}</strong>
          <template v-if="load">
            <span>{{ load.range }}</span>
            <span>{{ load.allocation }}</span>
            <span v-if="resolutions.length" v-bind="getStyles('hint')">{{
              labels.levelingHint
            }}</span>
          </template>
          <span v-bind="getStyles('conflictActions')">
            <Button
              v-for="id in taskIds.slice(0, LIMIT)"
              :key="id"
              variant="default"
              size="compact-sm"
              @click="show(id)"
            >
              {{
                load ? `${labels.showTask} ${controller.getTask(id)?.name ?? ''}` : labels.showTask
              }}
            </Button>
            <span v-if="taskIds.length > LIMIT">{{
              labels.moreConflicts(taskIds.length - LIMIT)
            }}</span>
            <Button
              v-for="resolution in resolutions"
              :key="resolution.id"
              variant="subtle"
              size="compact-sm"
              @click="resolve(conflict, resolution)"
            >
              {{ labels.resolutions[resolution.id] }}
            </Button>
          </span>
        </li>
      </ul>
      <p v-if="groups.length > LIMIT" v-bind="getStyles('hint')">
        {{ labels.moreConflicts(groups.length - LIMIT) }}
      </p>
    </Popover.Dropdown>
  </Popover>
</template>
