# @mantine-vue/gantt

Gantt chart for Mantine Vue with its own scheduling engine: dependencies, constraints, working
calendars, critical path, resources and leveling, costs, baselines, what-if scenarios, undo and redo,
imports and exports, and synchronization with any backend. The date editor uses
`@mantine-vue/dates` and `dayjs`.

## Installation

```bash
yarn add @mantine-vue/gantt @mantine-vue/core @mantine-vue/hooks @mantine-vue/dates dayjs

# or with npm
npm i @mantine-vue/gantt @mantine-vue/core @mantine-vue/hooks @mantine-vue/dates dayjs
```

Use Vue `^3.5.0` and matching Mantine Vue package versions. Wrap your
application in `MantineProvider` and import the chart styles after the core and dates styles.

```ts
import '@mantine-vue/core/styles.css'
import '@mantine-vue/dates/styles.css'
import '@mantine-vue/gantt/styles.css'
```

## Usage

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { Gantt, type GanttDependency, type GanttTask } from '@mantine-vue/gantt'

const tasks = ref<GanttTask[]>([
  { id: 'design', name: 'Design', start: '2030-04-01', duration: 5, progress: 40 },
  { id: 'build', name: 'Build', duration: 8 },
  { id: 'release', name: 'Release', type: 'milestone' },
])

const dependencies = ref<GanttDependency[]>([
  { id: '1', from: 'design', to: 'build' },
  { id: '2', from: 'build', to: 'release' },
])
</script>

<template>
  <Gantt v-model:tasks="tasks" v-model:dependencies="dependencies" style="height: 480px" />
</template>
```

## Connecting a backend

Pass an adapter to `<Gantt :adapter="adapter" />`. Only `load` is required. Implement `persist` to
save changes or use the built-in REST adapter for a compatible API.

```ts
import { createGanttRestAdapter } from '@mantine-vue/gantt'

const adapter = createGanttRestAdapter({ baseUrl: '/api/plan' })
```

See [backend integration](https://mantine-vue.dev/gantt/backend) for the request formats, lazy
loading and real-time events. Enforce permissions and rules on the server.

## Without the component

[useGantt](https://mantine-vue.dev/gantt/use-gantt) manages the plan, operations and history. Use it in
your own interface or pass its return value to the chart's `controller` prop. `calculateSchedule`
calculates a plan without a component, for example on a server.

## Documentation

See the [documentation](https://mantine-vue.dev/gantt/getting-started) for all options, examples for
construction, manufacturing, software and resource planning, and the
[features and limitations](https://mantine-vue.dev/gantt/features).
