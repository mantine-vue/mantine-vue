import { effectScope } from 'vue'
import { describe, expect, it } from 'vitest'
import { useGantt } from '../composables/use-gantt'
import { fitText, measureText, parsePath } from '../core/io/scene'
import { parseXml } from '../core/io/xml'
import { createGanttScene, createGanttTable, exportGantt } from '../export'
import { importGantt } from '../import'
import { createPlan } from './fixtures'

const setup = (options = {}) =>
  effectScope().run(() => useGantt<any>({ defaultData: createPlan(), ...options }))!

const toFile = async (gantt: any, format: any, options = {}) => {
  const { content, name } = await exportGantt(gantt, format, options)

  return Object.assign(new Blob([content as BlobPart]), { name })
}

describe('export', () => {
  it('writes the visible columns of all tasks', () => {
    const gantt = setup({ columns: ['name', 'end', 'duration', 'progress'] })

    gantt.collapseAll()

    const table = createGanttTable(gantt)

    expect(table.rows).toHaveLength(8)
    expect(table.rows[1].values).toEqual(['Survey', Date.UTC(2030, 3, 2, 17), '2d', 100])
    expect(createGanttTable(gantt, { visibleOnly: true }).rows).toHaveLength(3)
  })

  it.each(['csv', 'xlsx', 'json', 'xml'])('reads its own %s files', async (format) => {
    const gantt = setup({
      columns: ['wbs', 'name', 'start', 'end', 'duration', 'progress', 'predecessors', 'resources'],
    })
    const target = setup({ defaultData: {} })
    const { result, problems } = await importGantt(target, await toFile(gantt, format))
    const describePlan = (plan: typeof gantt) =>
      plan.data.value.tasks.map(({ id, name }) => {
        const { start, end, progress, isMilestone } = plan.getScheduled(id)!

        return [plan.state.value.tree.wbs.get(id), name, start, end, progress, isMilestone]
      })

    expect(result.ok).toBe(true)
    expect(problems).toEqual([])
    expect(describePlan(target)).toEqual(describePlan(gantt))
    expect(target.data.value.assignments.length).toBeGreaterThanOrEqual(4)
    await target.undo()
    expect(target.data.value.tasks).toEqual([])
  })

  it('replaces projects even when a JSON plan has no calendars', async () => {
    const source = setup({ defaultData: { projects: [{ id: 'new', name: 'New' }] } })
    const target = setup({ defaultData: { calendars: [{ id: 'old', name: 'Old' }] } })

    const { result } = await importGantt(target, await toFile(source, 'json'))

    expect(result.ok).toBe(true)
    expect(target.data.value.projects).toEqual(source.data.value.projects)
    expect(target.data.value.calendars).toEqual([])
  })

  it('adds imported tasks to a plan', async () => {
    const gantt = setup()
    const file = Object.assign(new Blob(['name,start\nExtra,2030-05-01']), { name: 'extra.csv' })

    await importGantt(gantt, file, { mode: 'append' })
    expect(gantt.data.value.tasks).toHaveLength(9)
    await expect(
      importGantt(gantt, Object.assign(new Blob(['']), { name: 'a.mpp' })),
    ).rejects.toThrow('mpp')
  })

  it('draws the chart', async () => {
    const gantt = setup()

    gantt.view.features = { ...gantt.view.features, critical: true }
    await gantt.saveBaseline()

    const { content } = await exportGantt(gantt, 'svg', { name: 'My <plan>' })
    const svg = parseXml(content as string)

    expect(svg.name).toBe('svg')
    expect(content).toContain('My &lt;plan&gt;')
    expect(content).toContain('>Foundation</text>')
    expect(createGanttScene(gantt, { rtl: true }).body).toHaveLength(
      createGanttScene(gantt).body.length,
    )
  })

  it('writes PDF files with a valid table of objects', async () => {
    const plan = createPlan()
    const gantt = setup({
      defaultData: {
        ...plan,
        tasks: Array.from({ length: 120 }, (_, index) => ({
          id: `${index}`,
          name: `Müller – ${index} €`,
          start: '2030-04-01',
          duration: 2,
        })),
      },
    })
    const { content } = await exportGantt(gantt, 'pdf', { paper: 'a4', name: 'Plan' })
    const text = new TextDecoder('latin1').decode(content as Uint8Array)
    const xref = Number(/startxref\n(\d+)/.exec(text)![1])
    const offsets = [...text.slice(xref).matchAll(/^(\d{10}) 00000 n/gm)].map(([, offset]) =>
      Number(offset),
    )

    expect(text.startsWith('%PDF-1.4')).toBe(true)
    expect(text.slice(xref, xref + 4)).toBe('xref')
    offsets.forEach((offset, index) =>
      expect(text.slice(offset).startsWith(`${index + 1} 0 obj`)).toBe(true),
    )
    expect(Number(/\/Count (\d+)/.exec(text)![1])).toBeGreaterThan(1)
  })

  it('measures and shortens text', () => {
    expect(measureText('AV', 10)).toBeCloseTo(13.34)
    expect(fitText('A long name', 30, 10)).toBe('A lon…')
    expect(parsePath('M1 2L3 -4.5Z')).toEqual([['M', 1, 2], ['L', 3, -4.5], ['Z']])
  })
})
