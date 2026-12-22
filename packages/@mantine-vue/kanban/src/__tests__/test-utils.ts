import { defineComponent, h, nextTick, type Component } from 'vue'
import { mount } from '@vue/test-utils'
import { MantineProvider } from '@mantine-vue/core'
import type { KanbanCard, KanbanColumn, KanbanSwimlane, KanbanUser } from '../types'

export const createColumns = (): KanbanColumn[] => [
  { id: 'todo', title: 'To do' },
  { id: 'doing', title: 'In progress' },
  { id: 'done', title: 'Done', done: true },
]

export const createLanes = (): KanbanSwimlane[] => [
  { id: 'web', title: 'Web' },
  { id: 'app', title: 'App' },
]

export const createCard = (
  id: string,
  columnId = 'todo',
  rest: Partial<KanbanCard> = {},
): KanbanCard => ({ id, columnId, title: `Card ${id}`, ...rest })

export const createCards = (): KanbanCard[] => [
  createCard('a'),
  createCard('b'),
  createCard('c'),
  createCard('d', 'doing'),
  createCard('e', 'done'),
]

export const USERS: KanbanUser[] = [
  { id: 'ann', name: 'Ann Lee', roles: ['manager'] },
  { id: 'bob', name: 'Bob Stone', roles: ['viewer'] },
]

export const idsIn = (cards: readonly KanbanCard<any>[], columnId: string) =>
  cards.filter((card) => card.columnId === columnId).map((card) => card.id)

export async function flush(times = 4) {
  for (let index = 0; index < times; index += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0))
    await nextTick()
  }
}

export function createDeferred<T = void>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve
    reject = onReject
  })

  return { promise, resolve, reject }
}

export function mountWithProvider(
  component: Component,
  props: Record<string, any> = {},
  slots = {},
  providerProps: Record<string, any> = {},
) {
  return mount(
    defineComponent({
      setup: () => () =>
        h(MantineProvider, { env: 'test', ...providerProps } as any, () =>
          h(component as any, props, slots),
        ),
    }),
    { attachTo: document.body },
  )
}

export function keydown(target: Element | Document, key: string, init: KeyboardEventInit = {}) {
  target.dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }),
  )
}

export const click = (element: Element, init: MouseEventInit = {}) =>
  element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...init }))
