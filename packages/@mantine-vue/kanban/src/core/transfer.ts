import type { KanbanBoardData, KanbanCard, KanbanColumn, KanbanSwimlane } from '../types'
import { createKanbanId, getFieldValue, setFieldValue } from './utils'

export const KANBAN_FORMAT_VERSION = 1

export interface KanbanBoardDocument<TData = any> extends KanbanBoardData<TData> {
  version: number
}

export function serializeBoard<TData>(board: KanbanBoardData<TData>): string {
  const document: KanbanBoardDocument<TData> = {
    version: KANBAN_FORMAT_VERSION,
    columns: board.columns,
    swimlanes: board.swimlanes,
    cards: board.cards,
  }

  return JSON.stringify(document, null, 2)
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function validateLists(item: Record<string, unknown>, path: string, fields: string[]) {
  for (const key of fields) {
    const list = item[key]
    if (list != null && (!Array.isArray(list) || list.some((value) => typeof value !== 'string'))) {
      throw new Error(`${path}.${key} must be an array of strings`)
    }
  }
}

const CARD_COLLECTIONS = {
  checklist: ['id', 'text'],
  attachments: ['id', 'name'],
  comments: ['id', 'body', 'createdAt'],
  dependencies: ['cardId', 'type'],
}

function validateCard(item: Record<string, unknown>, path: string) {
  validateLists(item, path, ['assigneeIds', 'labelIds', 'votes'])

  for (const [key, fields] of Object.entries(CARD_COLLECTIONS)) {
    const list = item[key]
    if (
      list != null &&
      (!Array.isArray(list) ||
        list.some(
          (value) => !isRecord(value) || fields.some((field) => typeof value[field] !== 'string'),
        ))
    ) {
      throw new Error(`Invalid ${path}.${key}`)
    }
  }
}

/** Reads a board from JSON. Throws an error that names what is wrong with it. */
export function parseBoard<TData = any>(source: string | unknown): KanbanBoardData<TData> {
  let document: unknown = source

  if (typeof source === 'string') {
    try {
      document = JSON.parse(source)
    } catch {
      throw new Error('The file is not valid JSON')
    }
  }

  if (!isRecord(document) || !Array.isArray(document.columns) || !Array.isArray(document.cards)) {
    throw new Error('A board needs `columns` and `cards`')
  }

  if (typeof document.version === 'number' && document.version > KANBAN_FORMAT_VERSION) {
    throw new Error(`Version ${document.version} of the format is not supported`)
  }

  const read = <T>(name: string, items: unknown, fields: string[]): T[] => {
    const ids = new Set<string>()

    if (!Array.isArray(items)) {
      throw new Error(`${name} must be an array`)
    }

    return items.map((item, index) => {
      const invalid = !isRecord(item) || fields.some((field) => typeof item[field] !== 'string')

      if (invalid) {
        throw new Error(
          `${name}[${index}] needs ${fields.map((field) => `\`${field}\``).join(', ')}`,
        )
      }

      const path = `${name}[${index}]`
      if (!item.id) {
        throw new Error(`${path} needs a nonempty id`)
      }

      if (name === 'cards') {
        validateCard(item, path)
      } else {
        validateLists(item, path, ['keys', 'allowedTransitions'])
        if (
          item.limit != null &&
          (!isRecord(item.limit) ||
            (item.limit.measure != null && typeof item.limit.measure !== 'function'))
        ) {
          throw new Error(`Invalid ${path}.limit`)
        }
      }

      if (ids.has(item.id as string)) {
        throw new Error(`${name}[${index}] repeats the id "${item.id}"`)
      }

      ids.add(item.id as string)

      return item as T
    })
  }

  return {
    columns: read<KanbanColumn>('columns', document.columns, ['id', 'title']),
    swimlanes: read<KanbanSwimlane>('swimlanes', document.swimlanes ?? [], ['id', 'title']),
    cards: read<KanbanCard<TData>>('cards', document.cards, ['id', 'columnId', 'title']),
  }
}

export interface KanbanCsvColumn<TData = any> {
  /** Field of the card, as a name or a path such as `data.amount`. */
  field: string

  /** Heading. The field by default. */
  header?: string

  /** Text of a cell. Lists are joined with `; ` by default. */
  format?: (card: KanbanCard<TData>) => string | number | null | undefined
}

export const DEFAULT_CSV_COLUMNS: KanbanCsvColumn[] = [
  'id',
  'title',
  'description',
  'columnId',
  'swimlaneId',
  'type',
  'priority',
  'assigneeIds',
  'labelIds',
  'startDate',
  'dueDate',
  'progress',
].map((field) => ({ field }))

const LIST_FIELDS = new Set(['assigneeIds', 'labelIds'])

function toCsvCell(value: unknown): string {
  const text = Array.isArray(value)
    ? value.join('; ')
    : value === null || value === undefined
      ? ''
      : typeof value === 'object'
        ? JSON.stringify(value)
        : String(value)

  // Spreadsheets run text that starts with these characters as a formula.
  const safe = typeof value !== 'number' && /^[=+\-@\t\r]/.test(text) ? `'${text}` : text

  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
}

export function cardsToCsv<TData>(
  cards: readonly KanbanCard<TData>[],
  columns: readonly KanbanCsvColumn<TData>[] = DEFAULT_CSV_COLUMNS,
): string {
  return [
    columns.map(({ field, header }) => toCsvCell(header ?? field)),
    ...cards.map((card) =>
      columns.map(({ field, format }) =>
        toCsvCell(format ? format(card) : getFieldValue(card, field)),
      ),
    ),
  ]
    .map((row) => row.join(','))
    .join('\r\n')
}

function parseCsvRows(source: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  // Excel writes a byte order mark.
  const text = source.replace(/^\uFEFF/, '')

  const endRow = () => {
    row.push(cell)
    cell = ''

    if (row.some((value) => value !== '')) {
      rows.push(row)
    }

    row = []
  }

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]

    if (quoted) {
      if (char !== '"') {
        cell += char
      } else if (text[index + 1] === '"') {
        cell += '"'
        index += 1
      } else {
        quoted = false
      }
    } else if (char === '"') {
      quoted = true
    } else if (char === ',') {
      row.push(cell)
      cell = ''
    } else if (char === '\n') {
      endRow()
    } else if (char !== '\r') {
      cell += char
    }
  }

  endRow()

  return rows
}

export interface KanbanCsvParseOptions {
  /** Maps headings of the file to fields of the card. Headings are used as fields by default. */
  fields?: Record<string, string>

  /** Column for rows without a `columnId`. */
  defaultColumnId: string
}

/** Reads cards from CSV with a heading row. Rows without a title are skipped. */
export function parseCsvCards<TData = any>(
  source: string,
  options: KanbanCsvParseOptions,
): KanbanCard<TData>[] {
  const [header, ...rows] = parseCsvRows(source)

  if (!header) {
    return []
  }

  const fields = header.map((name) => {
    const key = name.trim()

    return options.fields && Object.hasOwn(options.fields, key) ? options.fields[key] : key
  })

  return rows.flatMap((row) => {
    const card = fields.reduce<Record<string, unknown>>((current, field, index) => {
      const raw = (row[index] ?? '').trim()

      if (!field || raw === '') {
        return current
      }

      // Undoes the protection against formulas added by the export.
      const text = /^'[=+\-@]/.test(raw) ? raw.slice(1) : raw
      const value = LIST_FIELDS.has(field)
        ? text.split(';').map((item) => item.trim())
        : field === 'progress'
          ? Number(text)
          : text

      return setFieldValue(current, field, value)
    }, {})

    return typeof card.title === 'string'
      ? [
          {
            ...card,
            id: (card.id as string) || createKanbanId(),
            columnId: (card.columnId as string) || options.defaultColumnId,
          } as KanbanCard<TData>,
        ]
      : []
  })
}

/** Offers text as a file download. Does nothing on the server. */
export function downloadText(content: string, filename: string, type = 'application/json') {
  if (typeof document === 'undefined') {
    return
  }

  // The byte order mark makes Excel read CSV as UTF-8.
  const url = URL.createObjectURL(
    new Blob([type === 'text/csv' ? `\uFEFF${content}` : content], { type }),
  )
  const link = document.createElement('a')

  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
