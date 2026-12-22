# @mantine-vue/kanban

Kanban board for Mantine Vue: drag and drop for cards, columns and swimlanes, nested columns,
grouping, WIP limits, workflow rules, role-based permissions, a configurable card form, undo and
redo, virtualization, and optimistic synchronization with any backend.

## Installation

```bash
yarn add @mantine-vue/kanban @mantine-vue/core @mantine-vue/hooks

# or with npm
npm i @mantine-vue/kanban @mantine-vue/core @mantine-vue/hooks
```

Use Vue `^3.5.0` and matching Mantine Vue package versions. Wrap your
application in `MantineProvider` and import the board styles after the core styles.

```ts
import '@mantine-vue/core/styles.css'
import '@mantine-vue/kanban/styles.css'
```

## Usage

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { Kanban, type KanbanCard } from '@mantine-vue/kanban'

const columns = [
  { id: 'todo', title: 'To do' },
  { id: 'doing', title: 'In progress', limit: { max: 3 } },
  { id: 'done', title: 'Done', done: true },
]

const cards = ref<KanbanCard[]>([
  { id: '1', columnId: 'todo', title: 'Write the brief' },
  { id: '2', columnId: 'doing', title: 'Design the landing page' },
])
</script>

<template>
  <Kanban v-model:cards="cards" :default-columns="columns" style="height: 560px" />
</template>
```

## Connecting a backend

Pass an adapter to `<Kanban :adapter="adapter" />`. Only `load` is required. Implement
`persist` to save changes or use the built-in REST adapter for a compatible API.

```ts
import { createKanbanRestAdapter } from '@mantine-vue/kanban'

const adapter = createKanbanRestAdapter({ baseUrl: '/api/board' })
```

See [backend integration](https://mantine-vue.dev/kanban/backend) for the request formats,
pagination and error handling. Enforce permissions, limits and workflow rules on the server.

## Headless usage

[useKanban](https://mantine-vue.dev/kanban/use-kanban) manages the data, operations and history.
Use it in your own interface or pass its return value to the board's `controller` prop.

## Documentation

See the [documentation](https://mantine-vue.dev/kanban/getting-started) for all options, examples
for CRM, ERP, project management and issue tracking, and the
[features and limitations](https://mantine-vue.dev/kanban/features).
