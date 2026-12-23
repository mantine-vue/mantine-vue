import { bench, describe } from 'vitest'
import { effectScope, h, nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import { MantineProvider } from '@mantine-vue/core'
import { Kanban, useKanban, type KanbanCard, type KanbanColumn } from '@mantine-vue/kanban'

const COUNT = 10_000

const columns: KanbanColumn[] = Array.from({ length: 10 }, (_, index) => ({
  id: `column-${index}`,
  title: `Column ${index}`,
}))

const cards: KanbanCard[] = Array.from({ length: COUNT }, (_, index) => ({
  id: `card-${index}`,
  columnId: columns[index % columns.length].id,
  title: `Card ${index}`,
  priority: ['urgent', 'high', 'medium', 'low'][index % 4],
}))

const createBoard = () =>
  effectScope(true).run(() => useKanban({ defaultCards: cards, defaultColumns: columns }))!

describe(`controller with ${COUNT} cards`, () => {
  const board = createBoard()
  let step = 0

  bench('move one card', async () => {
    step += 1
    await board.moveCards('card-0', { columnId: columns[step % 10].id })
    void board.getCellCards('__root__', columns[0].id)
  })

  bench('update one card', async () => {
    step += 1
    await board.updateCard('card-5', { title: `Title ${step}` })
    void board.getCellCards('__root__', columns[0].id)
  })

  bench('search', () => {
    step += 1
    board.search.value = `card ${step % 100}`
    void board.getCellCards('__root__', columns[0].id)
    board.search.value = ''
  })

  bench('group by priority', () => {
    board.groupBy.value = ['priority']
    void board.visibleLanes.value
    void board.getCellCards('priority:high', columns[0].id)
    board.groupBy.value = []
  })
})

describe('component', () => {
  const render = (count: number) =>
    mount({
      setup: () => () =>
        h(MantineProvider, { env: 'test' }, () =>
          h(Kanban as any, { defaultColumns: columns, defaultCards: cards.slice(0, count) }),
        ),
    })

  for (const count of [100, COUNT]) {
    bench(`mount with ${count} cards`, async () => {
      const wrapper = render(count)

      await nextTick()
      wrapper.unmount()
    })
  }
})
