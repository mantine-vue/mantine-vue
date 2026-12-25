// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createBaseline } from '../core/baseline'
import { parseDate } from '../core/date'
import { toIcs } from '../core/io/ics'
import { parseGantt, serializeGantt } from '../core/io/json'
import { parseProjectXml, toProjectXml } from '../core/io/msproject'
import {
  guessImportFields,
  parseCsv,
  tableToDataset,
  toCsv,
  type GanttTable,
} from '../core/io/table'
import { parseXlsx, toXlsx } from '../core/io/xlsx'
import { escapeXml, parseXml } from '../core/io/xml'
import { createZip, readZip } from '../core/io/zip'
import { createState } from '../core/operations'
import { matchesFilter, createSearch, compareValues, buildRows } from '../core/query'
import { createDataset, createPlan, createTask, link } from './fixtures'

const at = (value: string) => parseDate(value)!

const table: GanttTable = {
  name: 'Plan: 2030/31',
  columns: [
    { id: 'name', header: 'Name', type: 'text' },
    { id: 'start', header: 'Start', type: 'date' },
    { id: 'end', header: 'End', type: 'datetime' },
    { id: 'progress', header: '% complete', type: 'percent' },
    { id: 'predecessors', header: 'Predecessors', type: 'text' },
  ],
  rows: [
    {
      level: 0,
      bold: true,
      values: ['Größe, "A" <&>', at('2030-04-01'), at('2030-04-03T17:00'), 50, null],
    },
    { level: 1, values: ['=1+1', at('2030-04-02'), null, 0, '1SS+2d'] },
  ],
}

describe('tables', () => {
  it('writes CSV that spreadsheets do not execute', () => {
    expect(toCsv(table).split('\r\n')).toEqual([
      'Name,Start,End,% complete,Predecessors',
      '"Größe, ""A"" <&>",2030-04-01,2030-04-03 17:00,50,',
      "'=1+1,2030-04-02,,0,1SS+2d",
    ])
    expect(toCsv(table, { delimiter: ';', indent: true })).toContain("\r\n  '=1+1;")
  })

  it('escapes CSV headings and formulas after whitespace without changing numbers', () => {
    const csv = toCsv({
      name: 'Plan',
      columns: [{ id: 'cost', type: 'number', header: '=1+1' }],
      rows: ['  =1+1', -10].map((value) => ({ values: [value], level: 0, bold: false })),
    })

    expect(csv).toBe("'=1+1\r\n'  =1+1\r\n-10")
  })

  it('reads CSV', () => {
    expect(parseCsv('\uFEFFa;b\r\n"1;""2""\n3";4\r\n\r\n')).toEqual([
      ['a', 'b'],
      ['1;"2"\n3', '4'],
    ])
    expect(parseCsv('a\tb,c')).toEqual([['a', 'b,c']])
  })

  it('writes and reads Excel files', async () => {
    const bytes = await toXlsx([table, { ...table, name: 'Second' }])
    const cells = await parseXlsx(bytes)

    expect(cells).toEqual([
      ['Name', 'Start', 'End', '% complete', 'Predecessors'],
      ['Größe, "A" <&>', '2030-04-01', '2030-04-03 17:00', '50'],
      ['=1+1', '2030-04-02', '', '0', '1SS+2d'],
    ])

    const files = await readZip(bytes)

    files.forEach((content) => expect(() => parseXml(content)).not.toThrow())
    expect(files.get('xl/workbook.xml')).toContain('name="Plan  2030 31"')
  })

  it('reads explicitly numeric Excel cells with percentage formatting', async () => {
    const bytes = await createZip({
      'xl/styles.xml': '<styleSheet><cellXfs><xf numFmtId="10"/></cellXfs></styleSheet>',
      'xl/worksheets/sheet1.xml':
        '<worksheet><sheetData><row><c r="A1" t="n"><v>0.75</v></c></row></sheetData></worksheet>',
    })

    expect(await parseXlsx(bytes)).toEqual([['75']])
  })

  it('rejects out-of-range columns and incorrect ZIP entry sizes', async () => {
    const bytes = await createZip({
      'xl/worksheets/sheet1.xml':
        '<worksheet><sheetData><row><c r="XFE1"/></row></sheetData></worksheet>',
    })

    await expect(parseXlsx(bytes)).rejects.toThrow('column')
    const view = new DataView(bytes.buffer)
    const directory = view.getUint32(bytes.length - 6, true)
    view.setUint32(directory + 24, 1, true)
    await expect(readZip(bytes)).rejects.toThrow('size')
  })

  it('reads shared strings and rich text', async () => {
    const bytes = await createZip({
      'xl/worksheets/sheet1.xml':
        '<worksheet><sheetData><row r="1"><c r="B1" t="s"><v>0</v></c></row></sheetData></worksheet>',
      'xl/sharedStrings.xml': '<sst><si><r><t>Rich </t></r><r><t>text</t></r></si></sst>',
    })

    expect(await parseXlsx(bytes)).toEqual([['', 'Rich text']])
    await expect(readZip(new Uint8Array(30))).rejects.toThrow('zip')
  })
})

describe('import of tables', () => {
  it('understands WBS codes, durations, people and predecessors', () => {
    let next = 0
    const { data, problems } = tableToDataset(
      [
        [
          'WBS',
          'Task name',
          'Start',
          'Duration',
          'Predecessors',
          'Resource names',
          '% Complete',
          'Finish',
        ],
        ['1', 'Phase', '', '', '', '', '', ''],
        ['1.1', 'A', '2030-04-01', '3 days', '', 'Ann; Bob [50%]', '50%', ''],
        ['1.2', 'B', '2030-4-2', '4h', '1.1FS+2d;9', 'Ann', '', 'soon'],
        ['1.3', 'Done', '', '0', '1.2', '', '', ''],
      ],
      { generateId: () => `n${(next += 1)}` },
    )

    expect(data.tasks).toMatchObject([
      { id: 'n1', name: 'Phase', parentId: null },
      { id: 'n2', parentId: 'n1', start: '2030-04-01', duration: 3, progress: 50 },
      { id: 'n3', parentId: 'n1', start: '2030-04-02', duration: 4, durationUnit: 'hour' },
      { id: 'n4', type: 'milestone' },
    ])
    expect(data.dependencies).toMatchObject([
      { from: 'n2', to: 'n3', type: 'FS', lag: 2 },
      { from: 'n3', to: 'n4' },
    ])
    expect(data.resources.map(({ name }) => name)).toEqual(['Ann', 'Bob'])
    expect(data.assignments[1]).toMatchObject({ units: 50 })
    expect(problems).toEqual([
      { row: 4, field: 'end', value: 'soon' },
      { row: 4, field: 'predecessors', value: '9' },
    ])
  })

  it('uses levels, ids and row numbers, and translated headers', () => {
    expect(guessImportFields(['Vorgang', 'x'], { name: 'Vorgang' })).toEqual(['name', null])

    const { data } = tableToDataset([
      ['name', 'level', 'predecessors'],
      ['A', '1', ''],
      ['B', '2', ''],
      ['C', '2', '2'],
      ['D', '1', '1'],
    ])
    const [a, b, c, d] = data.tasks

    expect([b.parentId, c.parentId, d.parentId]).toEqual([a.id, a.id, null])
    expect(data.dependencies.map(({ from }) => from)).toEqual([b.id, a.id])
  })
})

describe('Microsoft Project', () => {
  const plan = createPlan()

  it('keeps a plan intact', () => {
    const data = createDataset({
      ...plan,
      tasks: [
        ...plan.tasks.map((task) =>
          task.id === 'walls'
            ? {
                ...task,
                constraint: { type: 'fnlt' as const, date: '2030-05-01' },
                deadline: '2030-04-30',
                note: 'Mind <the> gap & more',
                priority: 700,
              }
            : task,
        ),
        createTask('manual', {
          scheduling: 'manual',
          start: '2030-04-20T10:00',
          duration: 5,
          durationUnit: 'hour',
        }),
        createTask('off', {
          inactive: true,
          calendarId: 'team',
          effortMode: 'fixed-effort',
          fixedCost: 12.5,
        }),
      ],
      dependencies: [
        ...plan.dependencies.map((item) =>
          item.id === 'foundation-walls' ? { ...item, lag: 3, lagElapsed: true } : item,
        ),
        link('survey', 'garden', 'SS', -1),
      ],
      calendars: [
        {
          id: 'site',
          name: 'Site',
          week: {
            1: ['07:00-12:00', '13:00-16:00'],
            2: ['07:00-15:00'],
            3: ['07:00-15:00'],
            4: ['07:00-15:00'],
            5: ['07:00-15:00'],
          },
          exceptions: [
            { name: 'Holiday', start: '2030-04-09' },
            { name: 'New year', start: '2020-01-01', yearly: true },
          ],
        },
        {
          id: 'team',
          name: 'Team',
          parentId: 'site',
          exceptions: [{ start: '2030-04-10', hours: ['08:00-10:00'] }],
        },
      ],
    })
    const project = { calendarId: 'site' }
    const { schedule } = createState(data, { project })
    const withBaseline = { ...data, baselines: [createBaseline(schedule, { name: 'Baseline' })] }
    const file = parseProjectXml(toProjectXml(withBaseline, schedule, { name: 'House', project }))
    const result = createState(file.data, { project: file.project })
    const byName = (state: ReturnType<typeof createState>) =>
      Object.fromEntries(
        state.data.tasks.map(({ id, name }) => {
          const { start, end, duration, cost, critical, isMilestone, isManual, deadline } =
            state.schedule.tasks.get(id)!

          return [name, { start, end, duration, cost, critical, isMilestone, isManual, deadline }]
        }),
      )

    expect(file.name).toBe('House')
    expect(byName(result)).toEqual(byName(createState(data, { project })))
    expect(file.data.tasks.find(({ name }) => name === 'Walls')).toMatchObject({
      note: 'Mind <the> gap & more',
      priority: 700,
      constraint: { type: 'fnlt', date: '2030-05-02T00:00' },
    })
    expect(file.data.tasks.find(({ name }) => name === 'Task off')).toMatchObject({
      inactive: true,
      effortMode: 'fixed-effort',
      fixedCost: 12.5,
    })
    expect(file.data.dependencies.find(({ lagElapsed }) => lagElapsed)).toMatchObject({
      lag: 3,
      lagUnit: 'day',
    })
    expect(Object.keys(file.data.baselines[0].tasks)).toHaveLength(9)
    expect(file.data.resources.map(({ type }) => type)).toEqual(['work', 'work', 'material'])
  })

  it('writes elements in the order of the schema', () => {
    const { schedule } = createState(plan)
    const root = parseXml(toProjectXml(plan, schedule))
    const names = root.children.map(({ name }) => name)
    const [task] = root.children.find(({ name }) => name === 'Tasks')!.children.slice(1)
    const order = [
      'UID',
      'ID',
      'Name',
      'Active',
      'Manual',
      'Type',
      'IsNull',
      'WBS',
      'OutlineNumber',
      'OutlineLevel',
      'Priority',
      'Start',
      'Finish',
      'Duration',
      'DurationFormat',
      'Work',
      'EffortDriven',
      'Recurring',
      'Milestone',
      'Summary',
      'Critical',
      'FixedCost',
      'PercentComplete',
      'Cost',
      'ActualStart',
      'ActualFinish',
      'ConstraintType',
      'CalendarUID',
      'ConstraintDate',
      'Deadline',
      'LevelingDelay',
      'IgnoreResourceCalendar',
      'Notes',
      'PredecessorLink',
    ]
    const positions = task.children.map(({ name }) => order.indexOf(name))

    expect(root.attributes.xmlns).toBe('http://schemas.microsoft.com/project')
    expect(names.slice(-4)).toEqual(['Calendars', 'Tasks', 'Resources', 'Assignments'])
    expect(positions).not.toContain(-1)
    expect(positions).toEqual([...positions].sort((a, b) => a - b))
  })

  it('writes recurring tasks as single ones and rejects other files', () => {
    const data = createDataset({
      tasks: [createTask('a', { recurrence: { frequency: 'weekly', count: 3 } })],
    })
    const file = parseProjectXml(toProjectXml(data, createState(data).schedule))

    expect(file.data.tasks).toHaveLength(4)
    expect(file.data.tasks[3].parentId).toBe(file.data.tasks[0].id)
    expect(() => parseProjectXml('<Other/>')).toThrow('Microsoft Project')
  })
})

describe('other formats', () => {
  it('writes and checks JSON', () => {
    const plan = createPlan()

    expect(parseGantt(serializeGantt(plan))).toEqual(plan)
    expect(() => parseGantt('[]')).toThrow()
    expect(() => parseGantt('{"tasks":[{"id":1}]}')).toThrow('tasks')
    expect(() => parseGantt('{"version":9,"tasks":[]}')).toThrow('Version 9')
    expect(() => parseGantt('{"tasks":[{"id":"a","name":"A"},{"id":"a","name":"B"}]}')).toThrow(
      'more than once',
    )
  })

  it('writes calendars', () => {
    const plan = createPlan()
    const ics = toIcs(
      { ...plan, tasks: [createTask('a', { name: `A, ${'ü'.repeat(60)}` })] },
      createState(createDataset({ tasks: [createTask('a')] })).schedule,
    )

    expect(ics).toContain('DTSTART:20300401T090000\r\n')
    expect(ics).toContain('SUMMARY:A\\, ')
    expect(ics.split('\r\n').every((line) => new TextEncoder().encode(line).length <= 75)).toBe(
      true,
    )
  })

  it('exports milestones as instantaneous events and escapes carriage returns', () => {
    const plan = createDataset({
      tasks: [createTask('a', { type: 'milestone', start: '2030-04-01', name: 'A\rB' })],
    })
    const ics = toIcs(plan, createState(plan).schedule)

    expect(ics).toContain('SUMMARY:A\\nB')
    expect(ics).not.toContain('DTEND:')
  })

  it('reads XML safely', () => {
    const root = parseXml(
      '<!DOCTYPE x [<!ENTITY a "b">]><p:x a=\'1 &lt; 2\'><![CDATA[<b>]]>&a;&#x41;<!-- c --><y/></p:x>',
    )

    expect(root).toMatchObject({ name: 'x', attributes: { a: '1 < 2' }, text: '<b>&a;A' })
    expect(() => parseXml('<a><b></a>')).toThrow()
    expect(escapeXml('a\u0000<"')).toBe('a&lt;&quot;')
  })
})

describe('queries', () => {
  const filter = (operator: any, value?: any) => ({ id: '1', field: 'x', operator, value })

  it('filters by type', () => {
    expect(matchesFilter('Größe', filter('contains', 'grosse'), 'text')).toBe(false)
    expect(matchesFilter('Café', filter('contains', 'cafe'), 'text')).toBe(true)
    expect(matchesFilter(5, filter('gte', '5'), 'number')).toBe(true)
    expect(matchesFilter(null, filter('lt', 5), 'number')).toBe(false)
    expect(matchesFilter(at('2030-04-01T16:00'), filter('equals', '2030-04-01'), 'date')).toBe(true)
    expect(matchesFilter(['Ann', 'Bob'], filter('equals', 'Bob'), 'select')).toBe(true)
    expect(matchesFilter(['Ann'], filter('not-equals', 'Bob'), 'select')).toBe(true)
    expect(matchesFilter([], filter('empty'), 'select')).toBe(true)
    expect(matchesFilter(false, filter('equals', 'true'), 'boolean')).toBe(false)
    expect(matchesFilter('x', filter('equals', ''), 'text')).toBe(true)
  })

  it('searches and sorts', () => {
    expect(createSearch('  ')).toBeNull()
    expect(createSearch('wall north')!(['North wall', null])).toBe(true)
    expect(['b', null, 'a10', 'a9'].sort((a, b) => compareValues(a, b, 'desc'))).toEqual([
      'b',
      'a10',
      'a9',
      null,
    ])
  })

  it('lists rows with their ancestors, sorted, collapsed or grouped', () => {
    const plan = createPlan()
    const { tree, schedule } = createState(plan)
    const base = {
      tree,
      getScheduled: (id: string) => schedule.tasks.get(id)!,
      isCollapsed: () => false,
    }
    const ids = (options = {}) => buildRows({ ...base, ...options }).map(({ key }) => key)

    expect(ids()).toHaveLength(8)
    expect(ids({ isCollapsed: (key: string) => key === 'build' })).toHaveLength(5)
    expect(ids({ isCollapsed: () => true, matches: (task: any) => task.id === 'walls' })).toEqual([
      'build',
      'walls',
    ])
    expect(ids({ compare: (a: any, b: any) => a.name.localeCompare(b.name) }).slice(0, 3)).toEqual([
      'build',
      'foundation',
      'garden',
    ])
    expect(
      ids({
        getGroups: (task: any) =>
          task.id === 'walls'
            ? [
                { id: 'x', label: 'X' },
                { id: 'y', label: 'Y' },
              ]
            : [{ id: '', label: 'None' }],
      }),
    ).toEqual([
      'group:x',
      'group:x:walls',
      'group:y',
      'group:y:walls',
      'group:',
      'group::survey',
      'group::drawings',
      'group::foundation',
      'group::garden',
      'group::handover',
    ])

    const previous = buildRows(base)
    const again = buildRows({ ...base, previous: new Map(previous.map((row) => [row.key, row])) })

    expect(again.every((row, index) => row === previous[index])).toBe(true)
  })
})
