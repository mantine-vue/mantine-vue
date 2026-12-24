import type { GanttController } from './composables/use-gantt'
import { parseGantt } from './core/io/json'
import {
  parseCsv,
  tableToDataset,
  type GanttImportField,
  type GanttTableImport,
} from './core/io/table'
import { completeDataset } from './core/operations'
import type { GanttDataset, GanttOperation, GanttProject, GanttResult } from './types'

export type GanttImportFormat = 'json' | 'csv' | 'xlsx' | 'xml'

export interface GanttImportOptions {
  /** Defaults to the file extension. */
  format?: GanttImportFormat

  /** Whether the plan is replaced or tasks are added at its end. @default 'replace' */
  mode?: 'replace' | 'append'

  /** Which column of a table contains what. Guessed from the headers by default. */
  fields?: (GanttImportField | null)[]
}

export interface GanttParsedFile<TData = any> {
  data: GanttDataset<TData>

  /** Settings of the project in the file. */
  project?: Partial<GanttProject>
  problems: GanttTableImport['problems']
}

/** File types an input for imports accepts. */
export const GANTT_IMPORT_TYPES = '.json,.csv,.tsv,.txt,.xlsx,.xml'

function getFormat(name: string): GanttImportFormat {
  const extension = name.split('.').at(-1)!.toLowerCase()

  switch (extension) {
    case 'json':
    case 'xlsx':
    case 'xml':
      return extension
    case 'csv':
    case 'tsv':
    case 'txt':
      return 'csv'
    default:
      throw new Error(`${extension} files are not supported`)
  }
}

/** Reads a file without changing a chart. Throws when the file is not valid. */
export async function parseGanttFile<TData = any>(
  file: Blob & { name?: string },
  options: GanttImportOptions & { labels?: Record<string, string>; generateId?: () => string } = {},
): Promise<GanttParsedFile<TData>> {
  const format = options.format ?? getFormat(file.name ?? '')

  if (format === 'json') {
    return { data: parseGantt<TData>(await file.text()), problems: [] }
  }

  if (format === 'xml') {
    const { parseProjectXml } = await import('./core/io/msproject')
    const { data, project } = parseProjectXml(await file.text())

    return { data: data as GanttDataset<any>, project, problems: [] }
  }

  const cells =
    format === 'xlsx'
      ? await (await import('./core/io/xlsx')).parseXlsx(new Uint8Array(await file.arrayBuffer()))
      : parseCsv(await file.text())
  const { data, problems } = tableToDataset(cells, options)

  return { data: completeDataset<TData>(data as Partial<GanttDataset<TData>>), problems }
}

/** Reads a file into a chart as one step that can be undone. */
export async function importGantt<TData>(
  gantt: GanttController<TData>,
  file: Blob & { name?: string },
  options: GanttImportOptions = {},
): Promise<GanttParsedFile<TData> & { result: GanttResult<TData> }> {
  const format = options.format ?? getFormat(file.name ?? '')
  const parsed = await parseGanttFile<TData>(file, {
    ...options,
    format,
    labels: gantt.labels.value.columns,
    generateId: gantt.generateId,
  })
  const { value: current } = gantt.data
  let operation: GanttOperation<TData> = { type: 'data:replace', data: parsed.data }

  if (options.mode === 'append') {
    const merge = <T extends { id: string }>(items: readonly T[], added: readonly T[]) => {
      const ids = new Set(items.map(({ id }) => id))

      return [...items, ...added.filter(({ id }) => !ids.has(id))]
    }

    operation = {
      type: 'data:replace',
      data: Object.fromEntries(
        (Object.keys(current) as (keyof typeof current)[]).map((name) => [
          name,
          merge(current[name] as { id: string }[], parsed.data[name] as { id: string }[]),
        ]),
      ) as unknown as GanttDataset<TData>,
    }
  } else if (format === 'csv' || format === 'xlsx') {
    operation.data = {
      ...parsed.data,
      calendars: current.calendars,
      projects: current.projects,
    }
  }

  return { ...parsed, result: await gantt.execute(operation) }
}
