<script setup lang="ts">
import { computed } from 'vue'
import { Box, Button, Group, Text } from '@mantine-vue/core'
import { formatGanttDate, useGantt } from '@mantine-vue/gantt'
import { plan, project } from './data'

const gantt = useGantt({ defaultData: plan, project })

const rows = computed(() => {
  const { start, end } = gantt.schedule.value

  if (start === null || end === null) {
    return []
  }

  const span = Math.max(end - start, 1)

  return gantt.rows.value.flatMap((row) =>
    row.type === 'task' && row.scheduled.scheduled
      ? [
          {
            ...row,
            left: `${((row.scheduled.start - start) / span) * 100}%`,
            width: `${Math.max(((row.scheduled.end - row.scheduled.start) / span) * 100, 1)}%`,
          },
        ]
      : [],
  )
})

const extend = (id: string) =>
  gantt.updateTask(id, { duration: (gantt.getTask(id)?.duration ?? 1) + 1 })
</script>

<template>
  <Group
    v-for="{ id, task, scheduled, level, left, width } in rows"
    :key="id"
    wrap="nowrap"
    gap="sm"
    mb="4"
  >
    <Text size="sm" w="140" truncate :pl="level * 16">{{ task.name }}</Text>
    <div
      style="position: relative; height: 20px; flex: 1"
      :title="`${formatGanttDate(scheduled.start)} – ${formatGanttDate(scheduled.end)}`"
    >
      <Box
        pos="absolute"
        h="20"
        :left="left"
        :w="width"
        :bg="scheduled.isSummary ? 'gray.5' : scheduled.critical ? 'red.6' : 'blue.6'"
      />
    </div>
    <Button
      size="compact-xs"
      variant="default"
      :disabled="scheduled.isSummary || scheduled.isMilestone"
      :aria-label="`Make ${task.name} one day longer`"
      @click="extend(id)"
    >
      +1 day
    </Button>
  </Group>
</template>
