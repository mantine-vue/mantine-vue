import { bench, describe } from 'vitest'
import { effectScope, h, nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import { MantineProvider } from '@mantine-vue/core'
import {
  calculateSchedule,
  Gantt,
  levelResources,
  useGantt,
  type GanttDataset,
  type GanttDependency,
  type GanttTask,
} from '@mantine-vue/gantt'

/** Phases of ten tasks that wait for each other. Every tenth phase waits for the one before it. */
function createPlan(count: number): GanttDataset {
  const tasks: GanttTask[] = []
  const dependencies: GanttDependency[] = []

  for (let phase = 0; tasks.length < count; phase += 1) {
    tasks.push({ id: `phase-${phase}`, name: `Phase ${phase}` })

    for (let step = 0; step < 9; step += 1) {
      const id = `${phase}-${step}`

      tasks.push({
        id,
        parentId: `phase-${phase}`,
        name: `Task ${id}`,
        start: '2030-01-07',
        duration: (step % 4) + 1,
      })

      if (step > 0) {
        dependencies.push({ id: `${id}-in`, from: `${phase}-${step - 1}`, to: id })
      } else if (phase % 10 !== 0) {
        dependencies.push({ id: `${id}-in`, from: `${phase - 1}-8`, to: id })
      }
    }
  }

  const resources = Array.from({ length: 50 }, (_, index) => ({
    id: `r${index}`,
    name: `Resource ${index}`,
  }))

  return {
    tasks,
    dependencies,
    resources,
    assignments: tasks.flatMap(({ id, parentId }, index) =>
      parentId ? [{ id: `a-${id}`, taskId: id, resourceId: `r${index % 50}` }] : [],
    ),
    calendars: [],
    projects: [],
    baselines: [],
  }
}

const options = { time: 1500, warmupTime: 200, warmupIterations: 2, iterations: 5 }
const plans = new Map([1000, 10_000, 100_000].map((count) => [count, createPlan(count)]))

describe('scheduling engine', () => {
  plans.forEach((plan, count) => {
    bench(
      `schedule ${count} tasks`,
      () => {
        calculateSchedule(plan)
      },
      options,
    )
  })

  bench(
    'level the resources of 1000 tasks',
    () => {
      levelResources(plans.get(1000)!)
    },
    options,
  )
})

for (const count of [10_000, 100_000]) {
  describe(`controller with ${count} tasks`, () => {
    const controller = effectScope(true).run(() => useGantt({ defaultData: plans.get(count) }))!
    let step = 0

    bench(
      'change a duration',
      async () => {
        step += 1
        await controller.updateTask('0-2', { duration: (step % 5) + 1 })
        void controller.rows.value
      },
      options,
    )

    bench(
      'rename a task',
      async () => {
        step += 1
        await controller.updateTask('5-2', { name: `Name ${step}` })
        void controller.rows.value
      },
      options,
    )

    bench(
      'search',
      () => {
        step += 1
        controller.view.search = `task ${step % 100}`
        void controller.rows.value
        controller.view.search = ''
      },
      options,
    )
  })
}

describe('component', () => {
  for (const count of [1000, 100_000]) {
    bench(
      `mount with ${count} tasks`,
      async () => {
        const wrapper = mount({
          setup: () => () =>
            h(MantineProvider, { env: 'test' }, () =>
              h(Gantt as any, { defaultData: plans.get(count) }),
            ),
        })

        await nextTick()
        wrapper.unmount()
      },
      options,
    )
  }
})
