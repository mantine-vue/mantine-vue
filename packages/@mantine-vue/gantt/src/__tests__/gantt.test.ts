import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, shallowRef } from 'vue'
import { flushPromises as flush } from '@vue/test-utils'
import { createGanttMemoryAdapter } from '../adapters/create-memory-adapter'
import { Gantt, type GanttExposed, type GanttProps } from '../components/Gantt'
import type { GanttTask } from '../types'
import { createPlan, createTask, link } from './fixtures'
import { click, keydown, mountWithProvider } from './test-utils'

/** Queries the document, since dialogs and menus render in portals. */
const $ = <T extends Element = HTMLElement>(selector: string) =>
  document.body.querySelector<T>(selector)
const $$ = <T extends Element = HTMLElement>(selector: string) => [
  ...document.body.querySelectorAll<T>(selector),
]

const cell = (id: string, column = 'name') => $(`[data-cell="${id}/${column}"]`)!
const bar = (id: string) => $(`[data-bar="${id}"]`)!
const rows = () => $$('[role="treegrid"] [data-row]').map((row) => row.dataset.row)
const button = (label: string) => $<HTMLButtonElement>(`button[aria-label="${label}"]`)!
const action = (id: string) => $<HTMLButtonElement>(`[data-action="${id}"]`)!
const buttonWithText = (text: string) =>
  $$<HTMLButtonElement>('button').find((element) => element.textContent?.trim() === text)!
const announcement = () => $('[role="status"][aria-live="polite"]')?.textContent?.trim()

function type(input: Element, value: string) {
  ;(input as HTMLInputElement).value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

const mounted: ReturnType<typeof mountWithProvider>[] = []

async function render(props: GanttProps & Record<string, any> = {}, slots = {}) {
  const wrapper = mountWithProvider(
    Gantt as any,
    { ...(props.adapter || props.tasks ? {} : { defaultData: createPlan() }), ...props },
    slots,
  )

  mounted.push(wrapper)
  await flush()

  const exposed = wrapper.findComponent({ name: 'Gantt' }).vm.$.exposed as GanttExposed

  return { wrapper, exposed, controller: exposed.controller }
}

async function openMenu(element: Element) {
  element.dispatchEvent(
    new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 5, clientY: 5 }),
  )
  await flush()
}

async function press(target: Element, key: string, init: KeyboardEventInit = {}) {
  keydown(target, key, init)
  await flush()
}

const pressActive = (key: string, init?: KeyboardEventInit) =>
  press(document.activeElement!, key, init)

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
  document.body.innerHTML = ''
  localStorage.clear()
})

describe('rendering', () => {
  it('draws the tree, the bars and the dependencies', async () => {
    await render()

    expect(rows()).toEqual([
      'design',
      'survey',
      'drawings',
      'build',
      'foundation',
      'walls',
      'garden',
      'handover',
    ])
    expect(cell('walls', 'wbs').textContent?.trim()).toBe('2.2')
    expect(cell('drawings', 'start').textContent?.trim()).toBe('Apr 3, 2030')
    expect(bar('design').dataset.kind).toBe('summary')
    expect(bar('handover').dataset.kind).toBe('milestone')
    expect($$('[data-link]')).toHaveLength(6)
  })

  it('names everything for assistive technology', async () => {
    await render()

    const grid = $('[role="treegrid"]')!
    const row = $('[role="row"][data-row="survey"]')!

    expect(grid.getAttribute('aria-label')).toBe('Tasks')
    expect(grid.getAttribute('aria-rowcount')).toBe('9')
    expect(row.getAttribute('aria-level')).toBe('2')
    expect(row.getAttribute('aria-posinset')).toBe('1')
    expect(row.getAttribute('aria-setsize')).toBe('2')
    expect($('[data-row="design"]')!.getAttribute('aria-expanded')).toBe('true')
    expect(bar('survey').getAttribute('aria-label')).toBe(
      'Survey, Apr 1, 2030 – Apr 2, 2030, 100% complete',
    )
  })

  it('replaces cells, headings, bars and the empty state', async () => {
    await render(
      { columns: ['name', { id: 'owner', header: 'Owner', value: () => 'Ann' }] },
      {
        'cell-owner': ({ value }: any) => h('b', { class: 'owner' }, value),
        'header-owner': ({ label }: any) => h('i', label),
        barLabel: ({ task }: any) => h('u', task.name),
      },
    )

    expect($$('.owner')).toHaveLength(8)
    expect($('[data-column="owner"] i')?.textContent).toBe('Owner')
    expect(bar('walls').querySelector('u')?.textContent).toBe('Walls')

    await render({ defaultData: {} }, { empty: () => h('p', { id: 'empty' }, 'Nothing') })

    expect($('#empty')?.textContent).toBe('Nothing')
  })

  it('takes a custom arrangement of its parts', async () => {
    await render({}, { default: () => [h(Gantt.Search as any), h(Gantt.Chart as any)] })

    expect($('input[aria-label="Search"]')).toBeTruthy()
    expect(buttonWithText('Add task')).toBeUndefined()
    expect(bar('survey')).toBeTruthy()
  })

  it('follows the Styles API', async () => {
    await render({ classNames: { bar: 'my-bar' }, styles: { root: { height: '500px' } } })

    expect($$('.my-bar')).toHaveLength(8)
    expect($('.mantine-Gantt-root')!.style.height).toBe('500px')
  })

  it('hides sections and shows only the grid or the timeline', async () => {
    await render({ sections: { toolbar: false }, defaultView: { layout: 'grid' } })

    expect($('[role="group"][aria-label="Toolbar"]')).toBeNull()
    expect(bar('survey')).toBeNull()

    mounted.splice(0).forEach((wrapper) => wrapper.unmount())
    await render({ defaultView: { layout: 'timeline' } })

    expect($('[role="treegrid"]')).toBeNull()
    expect(bar('survey')).toBeTruthy()
  })

  it('draws overlays', async () => {
    const { controller } = await render({
      markers: [{ id: 'visit', date: '2030-04-03', label: 'Visit' }],
      timeRanges: [{ id: 'easter', start: '2030-04-04', end: '2030-04-05', label: 'Easter' }],
      defaultView: { features: { critical: true, slack: true, progressLine: true } },
    })

    expect(bar('walls').dataset.critical).toBe('true')
    expect(bar('garden').dataset.critical).toBeUndefined()
    expect(document.body.textContent).toContain('Visit')
    expect(document.body.textContent).toContain('Easter')
    expect($$('.mantine-Gantt-slack')).toHaveLength(1)

    await controller.saveBaseline('First')
    await flush()

    expect($$('.mantine-Gantt-baseline').length).toBeGreaterThan(5)
  })

  it('uses other languages', async () => {
    await render({
      locale: 'de',
      labels: { addTask: 'Vorgang', columns: { name: 'Vorgangsname' } },
    })

    expect(buttonWithText('Vorgang')).toBeTruthy()
    expect($('[data-column="name"]')!.textContent).toContain('Vorgangsname')
    expect(cell('survey', 'start').textContent).toContain('2030')
    expect(cell('survey', 'start').textContent).not.toContain('Apr 1,')
  })
})

describe('states', () => {
  it('loads the plan of an adapter', async () => {
    const onLoad = vi.fn()

    vi.useFakeTimers()

    const adapter = createGanttMemoryAdapter({ data: createPlan(), latency: 50 })
    const wrapper = mountWithProvider(Gantt as any, { adapter, onLoad })

    mounted.push(wrapper)
    await vi.advanceTimersByTimeAsync(10)
    expect($('[aria-busy="true"]')).toBeTruthy()
    await vi.advanceTimersByTimeAsync(100)
    vi.useRealTimers()
    await flush()

    expect($('[aria-busy="true"]')).toBeNull()
    expect(bar('walls')).toBeTruthy()
    expect(onLoad).toHaveBeenCalledTimes(1)
  })

  it('offers to try again after loading failed', async () => {
    const load = vi
      .fn()
      .mockRejectedValueOnce(new Error('Offline'))
      .mockResolvedValueOnce(createPlan())

    await render({ adapter: { load } })
    expect(document.body.textContent).toContain('The plan could not be loaded')

    click(buttonWithText('Try again'))
    await flush()
    expect(bar('walls')).toBeTruthy()
  })

  it('reverts a change that could not be saved, and says so', async () => {
    const onError = vi.fn()
    const { controller } = await render({
      adapter: {
        load: async () => createPlan(),
        persist: async () => {
          throw new Error('Offline')
        },
      },
      onError,
    })

    await controller.updateTask('survey', { name: 'Changed' })
    await flush()

    expect(cell('survey').textContent).toContain('Survey')
    expect(onError).toHaveBeenCalled()
    expect($('[role="alert"], [role="status"]')).toBeTruthy()
  })

  it('explains that nothing matches, and resets the query', async () => {
    const { controller } = await render({ defaultView: { search: 'nothing' } })

    expect(rows()).toEqual([])
    expect(document.body.textContent).toContain('No task matches the search and filters')
    click(buttonWithText('Clear all'))
    await flush()
    expect(controller.view.search).toBe('')
    expect(rows()).toHaveLength(8)
  })

  it('leaves out everything that changes the plan when it is read-only', async () => {
    const { controller } = await render({ readOnly: true })

    expect(buttonWithText('Add task')).toBeUndefined()
    expect(button('Undo')).toBeNull()
    await openMenu(cell('survey'))
    expect(action('copy')).toBeTruthy()
    expect(action('delete')).toBeNull()
    await pressActive('Escape')

    cell('survey').focus()
    await press(cell('survey'), 'Delete')
    await press(bar('survey'), 'ArrowRight')
    expect(controller.getTask('survey')?.start).toBe(createPlan().tasks[1].start)
  })
})

describe('v-model', () => {
  it('reports changes and follows its props', async () => {
    const tasks = shallowRef<GanttTask[]>([createTask('a'), createTask('b')])
    const wrapper = mountWithProvider({
      setup: () => () =>
        h(Gantt as any, {
          tasks: tasks.value,
          dependencies: [link('a', 'b')],
          'onUpdate:tasks': (value: GanttTask[]) => {
            tasks.value = value
          },
        }),
    } as any)

    mounted.push(wrapper)
    await flush()
    expect(tasks.value[1].start).toBe('2030-04-01T09:00')

    await press(bar('b'), 'ArrowRight')
    expect(tasks.value[1].start).toMatch(/^2030-04-0[34]/)
    expect(cell('b', 'start').textContent).toContain('Apr')

    tasks.value = [createTask('c')]
    await flush()
    expect(rows()).toEqual(['c'])
  })

  it('binds search, grouping, sort, zoom and selection', async () => {
    const updates: Record<string, unknown> = {}
    const listen = (name: string) => (value: unknown) => {
      updates[name] = value
    }
    const { controller } = await render({
      search: '',
      sort: [],
      groupBy: null,
      dayWidth: 28,
      selectedIds: [],
      'onUpdate:search': listen('search'),
      'onUpdate:sort': listen('sort'),
      'onUpdate:groupBy': listen('groupBy'),
      'onUpdate:dayWidth': listen('dayWidth'),
      'onUpdate:selectedIds': listen('selectedIds'),
    })

    controller.view.search = 'walls'
    controller.view.sort = [{ field: 'name', direction: 'desc' }]
    controller.view.groupBy = 'type'
    controller.setSelection(['walls'])
    click(button('Zoom in'))
    await flush()

    expect(updates).toMatchObject({
      search: 'walls',
      sort: [{ field: 'name', direction: 'desc' }],
      groupBy: 'type',
      selectedIds: ['walls'],
    })
    expect(updates.dayWidth).toBeGreaterThan(28)
  })
})

describe('grid', () => {
  it('moves between cells with the keyboard, with a single tab stop', async () => {
    await render()

    expect($$('[role="gridcell"][tabindex="0"]')).toHaveLength(1)
    cell('design').focus()
    await pressActive('ArrowDown')
    expect(document.activeElement).toBe(cell('survey'))
    await pressActive('ArrowRight')
    expect(document.activeElement).toBe(cell('survey', 'start'))
    await pressActive('Home')
    expect(document.activeElement).toBe(cell('survey', 'wbs'))
    await pressActive('ArrowDown', { ctrlKey: true })
    expect(document.activeElement).toBe(cell('handover', 'wbs'))
    expect($$('[role="gridcell"][tabindex="0"]')).toHaveLength(1)
  })

  it('collapses and expands summaries', async () => {
    await render()

    cell('design').focus()
    await pressActive('ArrowLeft')
    expect(rows()).not.toContain('survey')
    await pressActive('ArrowRight')
    expect(rows()).toContain('survey')
    click(button('Collapse Build'))
    await flush()
    expect(rows()).toEqual(['design', 'survey', 'drawings', 'build', 'handover'])
  })

  it('edits cells in place', async () => {
    const { controller } = await render()

    cell('survey').focus()
    await pressActive('F2')
    type($('[data-cell="survey/name"] input')!, 'Land survey')
    await press($('[data-cell="survey/name"] input')!, 'Enter')
    expect(controller.getTask('survey')?.name).toBe('Land survey')

    cell('survey', 'duration').focus()
    await pressActive('4')
    expect($<HTMLInputElement>('[data-cell="survey/duration"] input')!.value).toBe('4')
    await press($('[data-cell="survey/duration"] input')!, 'Enter')
    expect(controller.getScheduled('drawings')?.start).toBe(Date.UTC(2030, 3, 5, 9))
  })

  it('discards an edit with Escape, and explains an invalid value', async () => {
    const { controller } = await render()

    cell('survey', 'duration').focus()
    await pressActive('F2')
    type($('[data-cell="survey/duration"] input')!, 'soon')
    await press($('[data-cell="survey/duration"] input')!, 'Enter')
    expect($('[data-cell="survey/duration"] input')!.getAttribute('aria-invalid')).toBe('true')
    await press($('[data-cell="survey/duration"] input')!, 'Escape')
    expect($('[data-cell="survey/duration"] input')).toBeNull()
    expect(controller.getTask('survey')?.duration).toBe(2)
    expect(document.activeElement).toBe(cell('survey', 'duration'))
  })

  it('reads dates that are typed into a cell', async () => {
    const { controller } = await render({ locale: 'de' })
    const input = () => $<HTMLInputElement>('[data-cell="survey/start"] input')!

    cell('survey', 'start').focus()
    await pressActive('F2')
    expect(input().type).toBe('text')
    expect(input().value).toBe('1. Apr. 2030')
    expect(input().getAttribute('aria-expanded')).toBe('true')
    type(input(), '3.4.2030')
    await press(input(), 'Enter')
    expect(controller.getTask('survey')?.start).toBe('2030-04-03T09:00')

    cell('survey', 'start').focus()
    await pressActive('4')
    expect(input().value).toBe('4')
    type(input(), '4. April')
    await press(input(), 'Enter')
    expect(controller.getTask('survey')?.start).toBe('2030-04-04T09:00')
  })

  it('keeps the cell open for text that is not a date', async () => {
    const { controller } = await render()
    const input = () => $<HTMLInputElement>('[data-cell="survey/start"] input')!

    cell('survey', 'start').focus()
    await pressActive('F2')
    type(input(), 'soon')
    await press(input(), 'Enter')
    expect(input().value).toBe('soon')
    expect(input().getAttribute('aria-invalid')).toBe('true')
    type(input(), '4/9')
    await press(input(), 'Enter')
    expect(controller.getTask('survey')?.start).toBe('2030-04-09T09:00')

    cell('survey', 'start').focus()
    await pressActive('F2')
    type(input(), 'soon')
    await press(input(), 'Escape')
    expect(input()).toBeNull()
    expect(controller.getTask('survey')?.start).toBe('2030-04-09T09:00')
    expect(document.activeElement).toBe(cell('survey', 'start'))
  })

  it('takes a day from the calendar, which marks the days without work', async () => {
    const { controller } = await render({
      firstWeekday: 0,
      defaultData: {
        ...createPlan(),
        calendars: [
          { id: 'site', name: 'Site', exceptions: [{ start: '2030-04-19', name: 'Good Friday' }] },
        ],
      },
      project: { start: '2030-04-01', calendarId: 'site' },
    })
    const day = (label: string) => $<HTMLButtonElement>(`[data-calendar] [aria-label^="${label}"]`)!

    cell('survey', 'start').focus()
    await pressActive('F2')
    expect(day('Friday, April 19, 2030').getAttribute('aria-label')).toContain('Good Friday')
    expect(day('Friday, April 19, 2030').hasAttribute('data-free')).toBe(true)
    expect(day('Saturday, April 6, 2030').hasAttribute('data-free')).toBe(true)
    expect(day('Monday, April 8, 2030').hasAttribute('data-free')).toBe(false)
    expect($('[data-calendar] thead')!.textContent).toMatch(/^\s*Sun/)
    click(day('Monday, April 8, 2030'))
    await flush()
    expect($('[data-calendar]')).toBeNull()
    expect(controller.getTask('survey')?.start).toBe('2030-04-08T09:00')
  })

  it('edits a date with a time', async () => {
    const { controller } = await render({
      columns: ['name', { id: 'visit', type: 'date', withTime: true, field: 'data.visit' }],
    })
    const input = () => $<HTMLInputElement>('[data-cell="survey/visit"] input')!

    cell('survey', 'visit').focus()
    await pressActive('F2')
    type(input(), 'Apr 12, 2030 9:30')
    await press(input(), 'Enter')
    expect((controller.getTask('survey') as any).data.visit).toBe('2030-04-12T09:30')

    cell('survey', 'visit').focus()
    await pressActive('F2')
    expect(input().value).toBe('Apr 12, 2030 09:30')
    click($('[data-calendar] [aria-label^="Tuesday, April 16, 2030"]')!)
    await flush()
    expect(input().value).toBe('Apr 16, 2030 09:30')

    const [hours, minutes] = $$<HTMLInputElement>('.mantine-Gantt-datePickerTime input')

    expect([hours, minutes].map((field) => field.getAttribute('aria-label'))).toEqual([
      'Hours',
      'Minutes',
    ])
    type(hours, '14')
    await flush()
    await press(hours, 'Enter')
    expect((controller.getTask('survey') as any).data.visit).toBe('2030-04-16T14:30')
  })

  it('writes predecessors as text', async () => {
    const { controller } = await render({ columns: ['wbs', 'name', 'predecessors'] })

    expect(cell('walls', 'predecessors').textContent?.trim()).toBe('2.1')
    cell('walls', 'predecessors').focus()
    await pressActive('F2')
    type($('[data-cell="walls/predecessors"] input')!, '2.1SS+1d, 1.2')
    await press($('[data-cell="walls/predecessors"] input')!, 'Enter')

    expect(
      controller.data.value.dependencies
        .filter(({ to }) => to === 'walls')
        .map(({ from, type: kind, lag }) => [from, kind ?? 'FS', lag ?? 0]),
    ).toEqual([
      ['foundation', 'SS', 1],
      ['drawings', 'FS', 0],
    ])
  })

  it('sorts with the header', async () => {
    const { controller } = await render()
    const header = $('[data-column="name"]')!

    click(header)
    await flush()
    expect(controller.view.sort).toEqual([{ field: 'name', direction: 'asc' }])
    expect(header.getAttribute('aria-sort')).toBe('ascending')
    expect(rows()).toEqual([
      'build',
      'foundation',
      'garden',
      'walls',
      'design',
      'drawings',
      'survey',
      'handover',
    ])
  })

  it('pins, hides and moves columns with the menu of the header', async () => {
    await render()
    const order = () => $$('[data-column]').map((element) => element.dataset.column)

    click(button('Options of Start'))
    await flush()
    click(action('pinColumn'))
    await flush()
    expect($('[data-column="start"]')!.dataset.pinned).toBeTruthy()

    click(button('Options of Finish'))
    await flush()
    click(action('hideColumn'))
    await flush()
    expect(order()).not.toContain('end')
  })
})

describe('selection', () => {
  it('follows clicks with modifier keys and offers bulk actions', async () => {
    const { controller } = await render()

    click(cell('survey'))
    click(cell('foundation'), { ctrlKey: true })
    await flush()
    expect([...controller.selectedIds.value]).toEqual(['survey', 'foundation'])
    expect(document.body.textContent).toContain('2 selected')

    click(cell('garden'), { shiftKey: true })
    await flush()
    expect([...controller.selectedIds.value].sort()).toEqual(['foundation', 'garden', 'walls'])

    await pressActive('Escape')
    expect(controller.selectedIds.value.size).toBe(0)
  })

  it('selects everything with the check box and the keyboard', async () => {
    const { controller } = await render()

    click(button('Select all') ?? $('input[aria-label="Select all"]')!)
    await flush()
    expect(controller.selectedIds.value.size).toBe(8)

    controller.setSelection([])
    cell('survey').focus()
    await pressActive('a', { ctrlKey: true })
    expect(controller.selectedIds.value.size).toBe(8)
  })
})

describe('changes with the keyboard', () => {
  it('moves and resizes bars', async () => {
    const { controller } = await render()

    bar('garden').focus()
    await pressActive('ArrowRight')
    expect(controller.getScheduled('garden')?.start).toBe(Date.UTC(2030, 3, 9, 9))
    expect(announcement()).toContain('Garden')
    await pressActive('ArrowRight', { shiftKey: true })
    expect(controller.getTask('garden')?.duration).toBe(2)
    await pressActive('ArrowDown')
    expect(document.activeElement).toBe(bar('handover'))
  })

  it('indents, moves, duplicates, deletes and undoes', async () => {
    const { controller } = await render()

    cell('garden').focus()
    await pressActive('ArrowUp', { altKey: true, shiftKey: true })
    expect(rows().slice(4, 7)).toEqual(['foundation', 'garden', 'walls'])
    await pressActive('ArrowRight', { altKey: true, shiftKey: true })
    expect(controller.getTask('garden')?.parentId).toBe('foundation')
    await pressActive('z', { ctrlKey: true })
    expect(controller.getTask('garden')?.parentId).toBe('build')

    await pressActive('d', { ctrlKey: true })
    expect(rows()).toHaveLength(9)
    await pressActive('z', { ctrlKey: true })
    expect(rows()).toHaveLength(8)

    cell('garden').focus()
    await pressActive('Delete')
    click(buttonWithText('Delete'))
    await flush()
    expect(rows()).not.toContain('garden')
    await press(document.body, 'z', { ctrlKey: true })
    cell('walls').focus()
    await pressActive('z', { ctrlKey: true })
    expect(rows()).toContain('garden')
  })

  it('leaves the keys of fields alone', async () => {
    const { controller } = await render()
    const search = $('input[aria-label="Search"]')!

    ;(search as HTMLElement).focus()
    controller.setSelection(['garden'])
    await press(search, 'Delete')
    expect(rows()).toContain('garden')
    expect($('[role="dialog"]')).toBeNull()
  })
})

describe('menus', () => {
  it('offers what is possible for a task', async () => {
    const { controller } = await render()

    await openMenu(cell('garden'))
    click(action('convert'))
    await flush()
    expect(controller.getTask('garden')?.type).toBe('milestone')

    await openMenu(bar('walls'))
    click(action('scheduling'))
    await flush()
    expect(controller.getTask('walls')?.scheduling).toBe('manual')
  })

  it('runs custom actions and leaves out what is not permitted', async () => {
    const run = vi.fn()

    await render({
      actions: [{ id: 'approve', scope: 'task', label: 'Approve', run }],
      taskMenu: ['approve', 'delete', 'duplicate'],
      permissions: { 'task:delete': false },
    })
    await openMenu(cell('survey'))
    expect(action('delete')).toBeNull()
    expect(action('duplicate')).toBeTruthy()
    click(action('approve'))
    await flush()
    expect(run.mock.calls[0][0].tasks.map(({ id }: GanttTask) => id)).toEqual(['survey'])
  })

  it('changes and deletes dependencies', async () => {
    const { controller } = await render()

    await openMenu($('[data-link="survey-drawings"] [data-hit]')!)
    click(action('deleteDependency'))
    await flush()
    expect(controller.getDependency('survey-drawings')).toBeUndefined()
  })

  it('saves a baseline and works in a scenario', async () => {
    const { controller } = await render()

    await controller.createScenario('Faster')
    await controller.updateTask('walls', { duration: 2 })
    await flush()
    expect(document.body.textContent).toContain('You are editing the scenario Faster')
    click(buttonWithText('Back to plan'))
    await flush()
    expect(controller.getTask('walls')?.duration).toBe(5)
  })
})

describe('form', () => {
  const field = (label: string) =>
    $$<HTMLLabelElement>('[role="dialog"] label')
      .filter((element) => element.textContent?.replace('*', '').trim() === label)
      .map((element) => document.getElementById(element.htmlFor) as HTMLInputElement)[0]

  it('saves the changes as one step', async () => {
    const onChange = vi.fn()
    const { controller, exposed } = await render({ onChange })

    exposed.openTask('foundation')
    await flush()
    expect(field('Name').value).toBe('Foundation')
    field('Name').focus()
    type(field('Name'), 'Base slab')
    field('Duration').focus()
    type(field('Duration'), '1w')
    await flush()
    // The plan is not touched before saving.
    expect(controller.getTask('foundation')?.name).toBe('Foundation')
    click(buttonWithText('Save'))
    await flush()

    expect(controller.getTask('foundation')).toMatchObject({ name: 'Base slab' })
    expect(controller.getScheduled('walls')?.start).toBe(Date.UTC(2030, 3, 15, 9))
    expect(onChange).toHaveBeenCalledTimes(1)
    await controller.undo()
    expect(controller.getTask('foundation')).toMatchObject({ name: 'Foundation', duration: 4 })
  })

  it('checks the name, and asks before changes are lost', async () => {
    const { exposed, controller } = await render()

    exposed.openTask('foundation')
    await flush()
    field('Name').focus()
    type(field('Name'), '')
    await flush()
    click(buttonWithText('Save'))
    await flush()
    expect(field('Name').getAttribute('aria-invalid')).toBe('true')
    type(field('Name'), 'Slab')
    await flush()
    await press(field('Name'), 'Escape')
    expect(document.body.textContent).toContain('The changes in the form are lost.')
    click(buttonWithText('Discard'))
    await flush()
    expect(controller.getTask('foundation')?.name).toBe('Foundation')
    expect(field('Name')).toBeUndefined()
  })

  it('leaves editing to the application', async () => {
    const onTaskOpen = vi.fn()
    const { exposed } = await render({ editor: 'none', onTaskOpen })

    exposed.openTask('walls')
    await flush()
    expect($('[role="dialog"]')).toBeNull()
    expect(onTaskOpen.mock.calls[0][0].id).toBe('walls')
  })
})

describe('dates in the form and the filters', () => {
  const openForm = async (exposed: GanttExposed, tab: string) => {
    exposed.openTask('survey')
    await flush()
    click($$('[role="tab"]').find((element) => element.textContent?.trim() === tab)!)
    await flush()
  }
  const field = (label: string) =>
    $$<HTMLLabelElement>('label')
      .find((element) => element.textContent?.replace('*', '').trim() === label)!
      .parentElement!.querySelector('input')!
  const leave = async (input: HTMLInputElement) => {
    input.blur()
    await flush()
  }

  it('applies a typed date when the field is left, and explains one it cannot read', async () => {
    const { controller, exposed } = await render()

    await openForm(exposed, 'Advanced')

    const input = field('Deadline')

    input.focus()
    expect($('[data-calendar]')).toBeNull()
    type(input, 'someday')
    await leave(input)
    expect(input.value).toBe('someday')
    expect($('[role="dialog"]')!.textContent).toContain(
      'Enter a valid date or choose one from the calendar.',
    )

    input.focus()
    type(input, '4/12/2030')
    await leave(input)
    expect(input.value).toBe('Apr 12, 2030')
    expect($('[role="dialog"]')!.textContent).not.toContain(
      'Enter a valid date or choose one from the calendar.',
    )
    click(buttonWithText('Save'))
    await flush()
    expect(controller.getTask('survey')?.deadline).toBe('2030-04-12')
  })

  it('opens the calendar with a click and closes it alone with Escape', async () => {
    const { exposed } = await render()

    await openForm(exposed, 'Advanced')

    const input = field('Deadline')

    input.focus()
    click(input)
    await flush()
    expect($('[data-calendar]')).not.toBeNull()
    await press(input, 'Escape')
    expect($('[data-calendar]')).toBeNull()
    expect(field('Deadline')).toBe(input)

    await press(input, 'ArrowDown')
    expect(document.activeElement!.closest('[data-calendar]')).not.toBeNull()
    await pressActive('Escape')
    expect($('[data-calendar]')).toBeNull()
    expect(document.activeElement).toBe(input)
  })

  it('filters by a date, and returns to the last one after text it cannot read', async () => {
    const { controller } = await render()

    controller.view.filters = [{ id: 'f', field: 'start', operator: 'gte', value: null }]
    await flush()
    click($$('button').find((element) => element.textContent?.trim().startsWith('Filter'))!)
    await flush()

    const input = $<HTMLInputElement>('input[role="combobox"][aria-label="Value"]')!

    input.focus()
    click(input)
    await flush()
    type(input, 'Apr 2, 2030')
    await press(input, 'Enter')
    expect(controller.view.filters[0].value).toBe('2030-04-02')
    expect($('[data-calendar]')).toBeNull()

    type(input, 'later')
    await press(input, 'Enter')
    await flush()
    expect(controller.view.filters[0].value).toBe('2030-04-02')
    expect(input.value).toBe('Apr 2, 2030')

    click(input)
    await flush()
    await press(input, 'Escape')
    expect($('[data-calendar]')).toBeNull()
    expect(input.isConnected).toBe(true)
  })
})

describe('toolbar', () => {
  it('adds tasks, and undoes with the buttons', async () => {
    await render()

    click(buttonWithText('Add task'))
    await flush()
    expect(rows()).toHaveLength(9)
    expect($('[role="treegrid"] input[aria-label]')).toBeTruthy()
    await pressActive('Escape')
    click(button('Undo'))
    await flush()
    expect(rows()).toHaveLength(8)
    click(button('Redo'))
    await flush()
    expect(rows()).toHaveLength(9)
  })

  it('searches and keeps the parents of matches', async () => {
    vi.useFakeTimers()
    await Promise.all([render(), vi.advanceTimersByTimeAsync(10)])
    type($('input[aria-label="Search"]')!, 'walls')
    await vi.advanceTimersByTimeAsync(500)
    vi.useRealTimers()
    await flush()

    expect(rows()).toEqual(['build', 'walls'])
    expect($('[data-row="build"]')!.dataset.dimmed).toBe('true')
  })
})

describe('full screen', () => {
  const root = () => $('.mantine-Gantt-root')!
  const requestFullscreen = vi.fn()
  const exitFullscreen = vi.fn()

  function setFullscreenElement(element: Element | null) {
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: element })
    document.documentElement.dispatchEvent(new Event('fullscreenchange'))
  }

  beforeEach(() => {
    requestFullscreen.mockImplementation(async () => setFullscreenElement(document.documentElement))
    exitFullscreen.mockImplementation(async () => setFullscreenElement(null))
    Object.assign(document.documentElement, { requestFullscreen })
    Object.assign(document, { exitFullscreen })
  })

  afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount())
    setFullscreenElement(null)
    Reflect.deleteProperty(document.documentElement, 'requestFullscreen')
    Reflect.deleteProperty(document, 'exitFullscreen')
    vi.clearAllMocks()
  })

  it('switches with the button and reports it', async () => {
    const onUpdate = vi.fn()

    await render({ 'onUpdate:fullscreen': onUpdate })
    click(button('Full screen'))
    await flush()
    expect(root().dataset.fullscreen).toBe('true')
    expect(requestFullscreen).toHaveBeenCalledOnce()

    click(button('Exit full screen'))
    await flush()
    expect(root().dataset.fullscreen).toBeUndefined()
    expect(exitFullscreen).toHaveBeenCalledOnce()
    expect(onUpdate.mock.calls).toEqual([[true], [false]])
  })

  it('follows its prop, and the browser when the user leaves', async () => {
    const fullscreen = shallowRef(false)

    mounted.push(
      mountWithProvider({
        setup: () => () =>
          h(Gantt as any, {
            defaultData: createPlan(),
            fullscreen: fullscreen.value,
            'onUpdate:fullscreen': (value: boolean) => {
              fullscreen.value = value
            },
          }),
      } as any),
    )
    await flush()
    fullscreen.value = true
    await flush()
    expect(root().dataset.fullscreen).toBe('true')

    setFullscreenElement(null)
    await flush()
    expect(fullscreen.value).toBe(false)
    expect(root().dataset.fullscreen).toBeUndefined()
    expect(exitFullscreen).not.toHaveBeenCalled()
  })

  it('fills the window when the browser refuses, and leaves with Escape', async () => {
    requestFullscreen.mockRejectedValue(new TypeError('Not allowed'))

    await render({ fullscreen: true })
    expect(root().dataset.fullscreen).toBe('true')

    cell('survey').focus()
    await pressActive(' ')
    await pressActive('Escape')
    expect(root().dataset.fullscreen).toBe('true')

    await pressActive('Escape')
    expect(root().dataset.fullscreen).toBeUndefined()
    expect(exitFullscreen).not.toHaveBeenCalled()
  })

  it('leaves the full screen of the application alone', async () => {
    setFullscreenElement(document.documentElement)

    const { exposed } = await render()

    exposed.toggleFullscreen()
    await flush()
    exposed.toggleFullscreen()
    await flush()
    expect(requestFullscreen).not.toHaveBeenCalled()
    expect(exitFullscreen).not.toHaveBeenCalled()
  })

  it('gives the screen back when it is removed', async () => {
    const { wrapper } = await render()

    click(button('Full screen'))
    await flush()
    mounted.splice(0)
    wrapper.unmount()
    await flush()
    expect(exitFullscreen).toHaveBeenCalledOnce()
  })

  it('runs from a shortcut, and can be left out', async () => {
    await render({ shortcuts: { fullscreen: 'mod+shift+F' }, sections: { fullscreen: false } })
    expect(button('Full screen')).toBeNull()

    cell('survey').focus()
    await pressActive('F', { ctrlKey: true, shiftKey: true, code: 'KeyF' })
    expect(root().dataset.fullscreen).toBe('true')
  })
})

describe('events', () => {
  it('reports rejected changes with the message of the rule', async () => {
    const onReject = vi.fn()
    const { controller } = await render({
      rules: [
        {
          id: 'names',
          validate: ({ after }) =>
            after.tasks.some(({ name }) => name === 'Bad') ? 'This name is not allowed.' : true,
        },
      ],
      onReject,
    })

    const result = await controller.updateTask('walls', { name: 'Bad' })

    await flush()
    expect(result.ok).toBe(false)
    expect(onReject).toHaveBeenCalledTimes(1)
    expect(document.body.textContent).toContain('This name is not allowed.')
  })

  it('reports clicks, which can be handled by the application', async () => {
    const { controller } = await render({
      onTaskClick: (_task: GanttTask, event: Event) => event.preventDefault(),
    })

    click(bar('walls'))
    await flush()
    expect(controller.selectedIds.value.size).toBe(0)
  })
})

describe('virtualization', () => {
  it('only renders the rows on the screen, and scrolls to others', async () => {
    const { exposed } = await render({
      defaultData: { tasks: Array.from({ length: 5000 }, (_, index) => createTask(`t${index}`)) },
    })

    expect(rows().length).toBeLessThan(80)
    expect($('[role="treegrid"]')!.getAttribute('aria-rowcount')).toBe('5001')
    exposed.scrollToTask('t4000')
    await flush()
    expect(rows()).toContain('t4000')
    expect(rows().length).toBeLessThan(80)
  })
})
