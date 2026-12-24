<script setup lang="ts">
import { Gantt, type GanttDependency, type GanttTask } from '@mantine-vue/gantt'

const PHASES = 1000
const tasks: GanttTask[] = []
const dependencies: GanttDependency[] = []

for (let phase = 0; phase < PHASES; phase += 1) {
  tasks.push({ id: `${phase}`, name: `Phase ${phase + 1}` })

  for (let step = 0; step < 9; step += 1) {
    const id = `${phase}.${step}`

    tasks.push({
      id,
      parentId: `${phase}`,
      name: `Task ${phase + 1}.${step + 1}`,
      duration: (step % 4) + 1,
      constraint: step === 0 ? { type: 'snet', date: `20${30 + (phase % 5)}-02-01` } : null,
    })

    if (step > 0) {
      dependencies.push({ id: `${id}-link`, from: `${phase}.${step - 1}`, to: id })
    }
  }
}
</script>

<template>
  <Gantt
    :default-data="{ tasks, dependencies }"
    :project="{ start: '2030-02-01' }"
    :columns="['wbs', 'name', 'start', 'end']"
    :grid-width="360"
    style="height: 560px"
  />
</template>
