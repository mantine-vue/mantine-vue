// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { MantineProvider } from '../../../core/src/core/MantineProvider'
import { Kanban } from '../components/Kanban'
import { createCard, createColumns, createLanes, USERS } from './fixtures'

const render = (props: Record<string, any>) =>
  renderToString(
    createSSRApp({ setup: () => () => h(MantineProvider, () => h(Kanban as any, props)) }),
  )

describe('server rendering', () => {
  it('contains the cards', async () => {
    const html = await render({
      defaultColumns: createColumns(),
      defaultSwimlanes: createLanes(),
      defaultCards: [createCard('a', 'todo', { swimlaneId: 'web', assigneeIds: ['ann'] })],
      users: USERS,
      persistKey: 'board',
      dragGroup: 'shared',
    })

    expect(html).toContain('Card a')
    expect(html).toContain('In progress')
  })

  it('keeps large boards small', async () => {
    const html = await render({
      defaultColumns: createColumns(),
      defaultCards: Array.from({ length: 2000 }, (_, index) => createCard(`c${index}`)),
    })

    expect(html.match(/data-card-id/g)).toHaveLength(20)
  })
})
