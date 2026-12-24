import type { GanttAssignment, GanttDataset, GanttDependency, GanttTask } from '../../types'
import { formatDay, parseDate, parseDuration } from '../date'
import { parseDependencies } from '../dependencies'
import { createGanttId } from '../utils'

export type GanttTableValue = string | number | boolean | null

export interface GanttTableColumn {
  id: string
  header: string

  /** Date values are ms, percentages are between 0 and 100. */
  type: 'text' | 'number' | 'date' | 'datetime' | 'percent'

  /** Width in px. */
  width?: number
}

/** Cells that are independent of a file format. */
export interface GanttTable {
  name: string
  columns: GanttTableColumn[]
  rows: { level: number; bold?: boolean; values: GanttTableValue[] }[]
}

const formatValue = (value: GanttTableValue, type: GanttTableColumn['type']) => {
  if (value === null) {
    return ''
  }

  if (type === 'date') {
    return formatDay(Number(value))
  }

  if (type === 'datetime') {
    return new Date(Number(value)).toISOString().slice(0, 16).replace('T', ' ')
  }

  return String(value)
}

export interface GanttCsvOptions {
  /** @default ',' */
  delimiter?: string

  /** Whether names are indented like in the chart. @default false */
  indent?: boolean
}

/** Text of a table. Values that a spreadsheet would run as a formula are escaped. */
export function toCsv(
  table: GanttTable,
  { delimiter = ',', indent }: GanttCsvOptions = {},
): string {
  const quote = (value: string) =>
    /["\r\n]/.test(value) || value.includes(delimiter) ? `"${value.replace(/"/g, '""')}"` : value
  const escapeFormula = (value: string) =>
    /^[\t\r\n]|^\s*[=+\-@]/.test(value) ? `'${value}` : value
  const nameIndex = table.columns.findIndex(({ id }) => id === 'name')

  return [
    table.columns.map(({ header }) => quote(escapeFormula(header))),
    ...table.rows.map(({ values, level }) =>
      values.map((value, index) => {
        const text = formatValue(value, table.columns[index].type)
        const prefix = indent && index === nameIndex ? '  '.repeat(level) : ''

        return quote(`${prefix}${typeof value === 'string' ? escapeFormula(text) : text}`)
      }),
    ),
  ]
    .map((cells) => cells.join(delimiter))
    .join('\r\n')
}

/** Cells of comma, semicolon or tab separated text. */
export function parseCsv(source: string, delimiter?: string): string[][] {
  const text = source.replace(/^\uFEFF/, '')
  const [firstLine] = text.split(/\r?\n/, 1)
  const separator =
    delimiter ??
    ['\t', ';', ','].reduce((best, item) =>
      firstLine.split(item).length > firstLine.split(best).length ? item : best,
    )
  const rows: string[][] = [[]]
  let cell = ''
  let isQuoted = false

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]

    if (isQuoted) {
      if (char === '"' && text[index + 1] === '"') {
        cell += '"'
        index += 1
      } else if (char === '"') {
        isQuoted = false
      } else {
        cell += char
      }
    } else if (char === '"' && cell === '') {
      isQuoted = true
    } else if (char === separator) {
      rows.at(-1)!.push(cell)
      cell = ''
    } else if (char === '\n') {
      rows.at(-1)!.push(cell.replace(/\r$/, ''))
      cell = ''
      rows.push([])
    } else {
      cell += char
    }
  }

  rows.at(-1)!.push(cell.replace(/\r$/, ''))

  return rows.filter((row) => row.some((value) => value.trim() !== ''))
}

/** Task fields a column of a file can be read into. */
export type GanttImportField =
  | 'id'
  | 'wbs'
  | 'level'
  | 'parent'
  | 'name'
  | 'start'
  | 'end'
  | 'duration'
  | 'progress'
  | 'predecessors'
  | 'resources'
  | 'type'
  | 'note'
  | 'cost'
  | 'priority'

const FIELD_NAMES: Record<GanttImportField, string[]> = {
  id: ['id', 'taskid', 'uid', '#'],
  wbs: ['wbs', 'wbscode', 'outlinenumber'],
  level: ['level', 'outlinelevel', 'indent'],
  parent: ['parent', 'parentid', 'parenttask'],
  name: ['name', 'task', 'taskname', 'title'],
  start: ['start', 'startdate', 'begin'],
  end: ['end', 'enddate', 'finish', 'finishdate', 'due', 'duedate'],
  duration: ['duration', 'days'],
  progress: ['progress', '%complete', 'percentcomplete', 'complete', '%', 'done'],
  predecessors: ['predecessors', 'predecessor', 'dependencies', 'dependson'],
  resources: ['resources', 'resource', 'resourcenames', 'assignee', 'assignees', 'assignedto'],
  type: ['type', 'tasktype'],
  note: ['note', 'notes', 'description', 'comment'],
  cost: ['fixedcost'],
  priority: ['priority'],
}

/** Guesses which column contains what, by common names and by the headers of the chart. */
export function guessImportFields(
  headers: readonly string[],
  labels: Partial<Record<string, string>> = {},
): (GanttImportField | null)[] {
  const normalize = (text: string) => text.toLowerCase().replace(/[\s_-]/g, '')
  const used = new Set<GanttImportField>()

  return headers.map((header) => {
    const key = normalize(header)
    const field = (Object.keys(FIELD_NAMES) as GanttImportField[]).find(
      (name) =>
        !used.has(name) &&
        (FIELD_NAMES[name].includes(key) || normalize(labels[name] ?? '\0') === key),
    )

    if (field) {
      used.add(field)
    }

    return field ?? null
  })
}

function parseTableDate(text: string) {
  const iso = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T ](\d{1,2}):(\d{2}))?/.exec(text.trim())

  if (!iso) {
    return null
  }

  const [, year, month, day, hour, minute] = iso
  const date = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
  const value = hour ? `${date}T${hour.padStart(2, '0')}:${minute}` : date

  return parseDate(value) === null ? null : value
}

export interface GanttTableImport {
  data: Pick<GanttDataset, 'tasks' | 'dependencies' | 'resources' | 'assignments'>

  /** Cells that were not understood, with the number of the row in the file. */
  problems: { row: number; field: GanttImportField; value: string }[]
}

/**
 * Turns rows of a file into tasks. The first row contains the headers.
 *
 * The hierarchy comes from a parent, a level or WBS codes, whichever is there. Predecessors refer
 * to ids, WBS codes or row numbers.
 */
export function tableToDataset(
  cells: readonly string[][],
  options: {
    fields?: readonly (GanttImportField | null)[]
    labels?: Partial<Record<string, string>>
    generateId?: () => string
  } = {},
): GanttTableImport {
  const [headers = [], ...rows] = cells
  const fields = options.fields ?? guessImportFields(headers, options.labels)
  const generateId = options.generateId ?? createGanttId
  const problems: GanttTableImport['problems'] = []
  const ids = new Map<string, string>()
  const codes = new Map<string, string>()
  const resources = new Map<string, { id: string; name: string }>()
  const assignments: GanttAssignment[] = []
  const dependencies: GanttDependency[] = []

  const records = rows.map((row, index) => {
    const values: Partial<Record<GanttImportField, string>> = {}

    fields.forEach((field, column) => {
      const value = row[column]?.trim()

      if (field && value) {
        values[field] = value
      }
    })

    const id = generateId()

    if (values.id) {
      ids.set(values.id, id)
    }

    if (values.wbs) {
      codes.set(values.wbs, id)
    }

    return { id, values, row: index + 2 }
  })
  const stack: { id: string; level: number }[] = []

  const getParent = (values: Partial<Record<GanttImportField, string>>, id: string) => {
    if (values.parent) {
      return ids.get(values.parent) ?? codes.get(values.parent) ?? null
    }

    if (values.level && Number.isFinite(Number(values.level))) {
      const level = Number(values.level)

      while (stack.length > 0 && stack.at(-1)!.level >= level) {
        stack.pop()
      }

      const parent = stack.at(-1)?.id ?? null

      stack.push({ id, level })

      return parent
    }

    return values.wbs?.includes('.')
      ? (codes.get(values.wbs.replace(/\.[^.]*$/, '')) ?? null)
      : null
  }

  const tasks = records.map(({ id, values, row }) => {
    const task: GanttTask = { id, name: values.name ?? '', parentId: getParent(values, id) }
    const read = <T>(
      field: GanttImportField,
      parse: (value: string) => T | null,
    ): T | undefined => {
      const value = values[field]
      const result = value === undefined ? undefined : parse(value)

      if (result === null) {
        problems.push({ row, field, value: value! })
      }

      return result ?? undefined
    }
    const readNumber = (value: string) => {
      const number = Number(value.replace(/[%\s]/g, ''))

      return Number.isFinite(number) ? number : null
    }

    const duration = read('duration', (value) => parseDuration(value))
    const type = values.type?.toLowerCase()

    Object.assign(
      task,
      Object.fromEntries(
        Object.entries({
          start: read('start', parseTableDate),
          end: read('end', parseTableDate),
          duration: duration?.value,
          durationUnit: duration && duration.unit !== 'day' ? duration.unit : undefined,
          progress: read('progress', readNumber),
          priority: read('priority', readNumber),
          fixedCost: read('cost', readNumber),
          note: values.note,
          type: type === 'milestone' || duration?.value === 0 ? 'milestone' : undefined,
        }).filter(([, value]) => value !== undefined),
      ),
    )

    values.resources
      ?.split(/[;,]/)
      .map((text) => /^\s*(.+?)\s*(?:[[(](\d+(?:\.\d+)?)%?[\])])?\s*$/.exec(text))
      .forEach((match) => {
        if (match) {
          const [, name, units] = match
          const resource = resources.get(name) ?? { id: generateId(), name }

          resources.set(name, resource)
          assignments.push({
            id: generateId(),
            taskId: id,
            resourceId: resource.id,
            ...(units ? { units: Number(units) } : {}),
          })
        }
      })

    return task
  })

  records.forEach(({ id, values, row }) => {
    if (!values.predecessors) {
      return
    }

    const parsed = parseDependencies(values.predecessors)

    if (!parsed) {
      problems.push({ row, field: 'predecessors', value: values.predecessors })
      return
    }

    parsed.forEach(({ key, ...dependency }) => {
      const from =
        ids.get(key) ??
        codes.get(key) ??
        (ids.size + codes.size === 0 ? records[Number(key) - 1]?.id : undefined)

      if (!from) {
        problems.push({ row, field: 'predecessors', value: key })
      } else if (from !== id) {
        dependencies.push({
          id: generateId(),
          from,
          to: id,
          type: dependency.type,
          ...(dependency.lag
            ? {
                lag: dependency.lag,
                lagUnit: dependency.lagUnit,
                ...(dependency.lagElapsed ? { lagElapsed: true } : {}),
              }
            : {}),
        })
      }
    })
  })

  return {
    data: { tasks, dependencies, resources: [...resources.values()], assignments },
    problems,
  }
}
