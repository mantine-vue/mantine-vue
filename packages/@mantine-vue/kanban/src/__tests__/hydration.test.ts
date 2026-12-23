import { afterEach, expect, it, vi } from 'vitest'
import { createSSRApp, h, nextTick } from 'vue'
import { flushPromises as flush } from '@vue/test-utils'
import { renderToString } from 'vue/server-renderer'
import { MantineProvider } from '../../../core/src/core/MantineProvider'
import { Kanban } from '../components/Kanban'
import { createCard, createColumns, createLanes, USERS } from './fixtures'

afterEach(() => {
  document.body.innerHTML = ''
  localStorage.clear()
})

const createApp = (props: Record<string, any>) =>
  createSSRApp({ setup: () => () => h(MantineProvider, () => h(Kanban as any, props)) })

it.each([
  ['a plain board', {}],
  ['swimlanes', { defaultSwimlanes: createLanes() }],
  ['remembered state', { persistKey: 'board' }],
  ['sections for managing', { sections: { addColumn: true, addSwimlane: true } }],
])('takes over the markup of the server: %s', async (_name, rest) => {
  const props = {
    defaultColumns: createColumns(),
    defaultCards: [
      createCard('a', 'todo', { swimlaneId: 'web', assigneeIds: ['ann'], dueDate: '2030-01-02' }),
      createCard('b', 'doing', { priority: 'high', labelIds: ['x'] }),
    ],
    labelOptions: [{ id: 'x', name: 'X' }],
    users: USERS,
    ...rest,
  }
  const container = document.body.appendChild(document.createElement('div'))

  container.innerHTML = await renderToString(createApp(props))
  // State that only the browser knows must not change the first render.
  localStorage.setItem('board', JSON.stringify({ search: 'a', collapsedColumns: ['doing'] }))

  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  const app = createApp(props)

  app.mount(container)
  await nextTick()
  await flush()

  // Vue reports the empty slot of every `<input>` of the core package, with or without a board.
  const mismatches = warn.mock.calls.flatMap(([message, element]: unknown[]) =>
    /hydrat/i.test(String(message)) && !(element instanceof HTMLInputElement)
      ? [`${message} ${element instanceof Element ? element.outerHTML : element}`]
      : [],
  )

  expect(mismatches).toEqual([])
  expect(container.querySelector('[data-card-id="a"]')).toBeTruthy()
  app.unmount()
  warn.mockRestore()
  error.mockRestore()
})
