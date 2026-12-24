import { getCellText, getColumnHeader, getColumnValue, type ResolvedGanttColumn } from './columns'
import type { GanttController } from './composables/use-gantt'
import {
  DEFAULT_ZOOM_LEVELS,
  getFittingDayWidth,
  getZoomLevel,
  TimeAxis,
  type GanttZoomLevel,
} from './core/axis'
import { DAY, parseDate, parseEndDate } from './core/date'
import { serializeGantt } from './core/io/json'
import type { GanttPdfOptions } from './core/io/pdf'
import {
  fitText,
  line,
  mirrorShapes,
  parsePath,
  rect,
  type GanttScene,
  type GanttShape,
} from './core/io/scene'
import {
  toCsv,
  type GanttCsvOptions,
  type GanttTable,
  type GanttTableColumn,
} from './core/io/table'
import type { GanttRow, GanttTaskRow } from './core/query'
import { getLinkPath, getLinkPoints } from './core/routing'
import { formatTick } from './core/ticks'

export type GanttExportFormat = 'json' | 'csv' | 'xlsx' | 'xml' | 'ics' | 'svg' | 'png' | 'pdf'

export interface GanttExportOptions extends GanttPdfOptions {
  /** Name of the file without an extension, and title of the document. */
  name?: string

  /** Column ids. Defaults to the ones on the screen. */
  columns?: string[]

  /** Whether collapsed and filtered tasks are left out. @default false */
  visibleOnly?: boolean

  /** Options of CSV files. */
  csv?: GanttCsvOptions

  /** Width of a day in px, for images and documents. Fits the plan by default. */
  dayWidth?: number

  /** Width of the timeline in px when the width of a day is not given. @default 1400 */
  timelineWidth?: number
  zoomLevels?: GanttZoomLevel[]

  /** Whether images are drawn from right to left. */
  rtl?: boolean

  /** Hex value of a color of a task. Defaults to the colors of the default theme. */
  getColor?: (color: string) => string | undefined

  /** Pixel density of PNG images. @default 2 */
  scale?: number
}

export interface GanttFile {
  name: string
  type: string
  content: string | Uint8Array | Blob
}

const TYPES: Record<GanttExportFormat, string> = {
  json: 'application/json',
  csv: 'text/csv',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  xml: 'application/xml',
  ics: 'text/calendar',
  svg: 'image/svg+xml',
  png: 'image/png',
  pdf: 'application/pdf',
}

const getColumns = <TData>(gantt: GanttController<TData>, ids?: readonly string[]) =>
  ids ? ids.flatMap((id) => gantt.getColumn(id) ?? []) : gantt.visibleColumns.value

/** Tasks as rows, either those on the screen or all of them. */
function getRows<TData>(gantt: GanttController<TData>, visibleOnly = false): GanttRow<TData>[] {
  if (visibleOnly) {
    return gantt.rows.value
  }

  const { tree, schedule } = gantt.state.value

  return tree.ordered.map((task) => ({
    type: 'task',
    key: task.id,
    id: task.id,
    task,
    scheduled: schedule.tasks.get(task.id)!,
    wbs: tree.wbs.get(task.id)!,
    level: tree.levels.get(task.id)!,
    hasChildren: tree.children.has(task.id),
    expanded: true,
    matches: true,
    position: 0,
    siblings: 0,
    parentKey: null,
  }))
}

function getTableType({
  type,
  withTime,
  format,
  id,
}: ResolvedGanttColumn<any>): GanttTableColumn['type'] {
  switch (type) {
    case 'date':
      return withTime ? 'datetime' : 'date'
    case 'percent':
      return 'percent'
    case 'number':
    case 'currency':
      return format && id !== 'effort' ? 'text' : 'number'
    default:
      return 'text'
  }
}

/** Cells of the grid with their types, for spreadsheets. */
export function createGanttTable<TData>(
  gantt: GanttController<TData>,
  options: Pick<GanttExportOptions, 'columns' | 'visibleOnly' | 'name'> = {},
): GanttTable {
  const columns = getColumns(gantt, options.columns)
  const { value: context } = gantt.columnContext
  const types = columns.map(getTableType)

  return {
    name: options.name ?? context.labels.grid,
    columns: columns.map((column, index) => ({
      id: column.id,
      header: getColumnHeader(column, context.labels),
      type: types[index],
      width: column.width,
    })),
    rows: getRows(gantt, options.visibleOnly).map((row) =>
      row.type === 'group'
        ? {
            level: 0,
            bold: true,
            values: columns.map(({ id }) => (id === 'name' ? row.label : null)),
          }
        : {
            level: row.level,
            bold: row.scheduled.isSummary,
            values: columns.map((column, index) => {
              if (types[index] === 'text') {
                return getCellText(column, row.task, context) || null
              }

              const value = getColumnValue(column, row.task, context)

              // Midnight at the end of a day still belongs to it.
              return typeof value === 'number'
                ? types[index] === 'date' && value % DAY === 0 && /end$/i.test(column.id)
                  ? value - DAY
                  : value
                : null
            }),
          },
    ),
  }
}

/** Filled shades of the default theme, so that files can be created without the components. */
const THEME_COLORS: Record<string, string> = {
  dark: '#2e2e2e',
  gray: '#868e96',
  red: '#fa5252',
  pink: '#e64980',
  grape: '#be4bdb',
  violet: '#7950f2',
  indigo: '#4c6ef5',
  blue: '#228be6',
  cyan: '#15aabf',
  teal: '#12b886',
  green: '#40c057',
  lime: '#82c91e',
  yellow: '#fab005',
  orange: '#fd7e14',
}

const COLORS = {
  text: '#212529',
  muted: '#5c636a',
  border: '#dee2e6',
  head: '#f1f3f5',
  free: '#f4f5f7',
  bar: THEME_COLORS.blue,
  summary: '#495057',
  critical: THEME_COLORS.red,
  baseline: '#adb5bd',
  link: '#868e96',
}

const ROW_HEIGHT = 28
const SCALE_HEIGHT = 22
const TITLE_HEIGHT = 34
const FONT_SIZE = 11

const getThemeHex = (color: string) =>
  THEME_COLORS[color] ?? (color.startsWith('#') ? color : undefined)

/** Draws the grid and the timeline. The result can be written as an image or a document. */
export function createGanttScene<TData>(
  gantt: GanttController<TData>,
  options: GanttExportOptions = {},
): GanttScene {
  const { value: context } = gantt.columnContext
  const { schedule, labels, locale } = {
    schedule: gantt.schedule.value,
    labels: gantt.labels.value,
    locale: gantt.locale.value,
  }
  const { features } = gantt.view
  const columns = getColumns(gantt, options.columns)
  const rows = getRows(gantt, options.visibleOnly)
  const getColor = (color: string | null | undefined, fallback: string) =>
    (color ? (options.getColor?.(color) ?? getThemeHex(color)) : undefined) ?? fallback
  const typeColors = new Map(gantt.taskTypes.value.map(({ id, color }) => [id, color]))
  const start = (schedule.start ?? gantt.now.value ?? 0) - DAY
  const end = (schedule.end ?? start + 30 * DAY) + 2 * DAY
  const dayWidth = options.dayWidth ?? getFittingDayWidth(start, end, options.timelineWidth ?? 1400)
  const axis = new TimeAxis({
    start,
    end,
    dayWidth,
    calendar: context.registry.get(gantt.project.value.calendarId),
    stretchWorkingHours: dayWidth < 200,
    hideNonWorkingTime: gantt.view.hideNonWorkingTime,
  })
  const { scales } = getZoomLevel(options.zoomLevels ?? DEFAULT_ZOOM_LEVELS, dayWidth)
  const tableWidth = columns.reduce((sum, { width }) => sum + width, 0)
  const width = tableWidth + axis.width
  const titleHeight = options.name ? TITLE_HEIGHT : 0
  const headerHeight = titleHeight + scales.length * SCALE_HEIGHT
  const bodyHeight = rows.length * ROW_HEIGHT
  const toX = (time: number) => tableWidth + axis.toX(time)
  const header: GanttShape[] = [rect(0, 0, width, headerHeight, { fill: '#ffffff' })]
  const body: GanttShape[] = []

  if (options.name) {
    header.push({
      type: 'text',
      x: 0,
      y: 20,
      text: options.name,
      size: 16,
      bold: true,
      color: COLORS.text,
    })
  }

  header.push(rect(0, titleHeight, width, headerHeight - titleHeight, { fill: COLORS.head }))

  let left = 0

  columns.forEach((column) => {
    header.push({
      type: 'text',
      x: left + 8,
      y: headerHeight - 7,
      text: fitText(getColumnHeader(column, labels), column.width - 12, FONT_SIZE, true),
      size: FONT_SIZE,
      bold: true,
      color: COLORS.text,
    })
    left += column.width
  })

  scales.forEach((scale, index) => {
    const top = titleHeight + index * SCALE_HEIGHT

    axis.getTicks(scale, 0, axis.width).forEach((tick) => {
      const x = tableWidth + tick.x
      const text = fitText(formatTick(tick, scale, locale, labels), tick.width - 4, 10)

      header.push(line(x, top, x, top + SCALE_HEIGHT, { stroke: COLORS.border }))

      if (text) {
        header.push({
          type: 'text',
          x: x + tick.width / 2,
          y: top + 15,
          text,
          size: 10,
          anchor: 'middle',
          color: COLORS.muted,
        })
      }

      if (index === scales.length - 1 && tick.width > 14) {
        body.push(line(x, 0, x, bodyHeight, { stroke: COLORS.head }))
      }
    })
    header.push(line(tableWidth, top, width, top, { stroke: COLORS.border }))
  })
  header.push(line(0, headerHeight, width, headerHeight, { stroke: COLORS.border }))

  if (features.nonWorkingTime && dayWidth >= 6) {
    axis
      .getNonWorkingRanges(0, axis.width)
      .forEach((range) =>
        body.unshift(rect(tableWidth + range.x, 0, range.width, bodyHeight, { fill: COLORS.free })),
      )
  }

  const positions = new Map<string, number>()

  rows.forEach((row, index) => {
    if (row.type === 'task' && !positions.has(row.id)) {
      positions.set(row.id, index)
    }
  })

  if (features.dependencies) {
    gantt.data.value.dependencies.forEach((dependency) => {
      const from = schedule.tasks.get(dependency.from)
      const to = schedule.tasks.get(dependency.to)
      const fromRow = positions.get(dependency.from)
      const toRow = positions.get(dependency.to)

      if (!from?.scheduled || !to?.scheduled || fromRow === undefined || toRow === undefined) {
        return
      }

      const isCritical = features.critical && schedule.criticalDependencies.has(dependency.id)
      const color = isCritical ? COLORS.critical : getColor(dependency.color, COLORS.link)
      const getEdges = (task: typeof from, position: number) => {
        const half = task.isMilestone ? 7 : 0

        return {
          left: toX(task.start) - half,
          right: toX(task.end) + half,
          y: (position + 0.5) * ROW_HEIGHT,
        }
      }
      const points = getLinkPoints({
        type: dependency.type ?? 'FS',
        from: getEdges(from, fromRow),
        to: getEdges(to, toRow),
        rowHeight: ROW_HEIGHT,
        gap: 8,
      })
      const { x, y } = points.at(-1)!
      const direction = points.at(-2)!.x <= x ? -5 : 5

      body.push(
        { type: 'path', commands: parsePath(getLinkPath(points)), stroke: color },
        {
          type: 'path',
          commands: [
            ['M', x, y],
            ['L', x + direction, y - 3.5],
            ['L', x + direction, y + 3.5],
            ['Z'],
          ],
          fill: color,
        },
      )
    })
  }

  const drawTask = ({ task, scheduled }: GanttTaskRow<TData>, top: number) => {
    const middle = top + ROW_HEIGHT / 2
    const planned = features.baseline ? context.baseline?.tasks[task.id] : undefined
    const isCritical = features.critical && scheduled.critical
    const color = isCritical
      ? COLORS.critical
      : getColor(
          task.color ?? typeColors.get(task.type ?? ''),
          scheduled.isSummary || scheduled.isMilestone ? COLORS.summary : COLORS.bar,
        )
    const opacity = scheduled.isInactive ? 0.4 : undefined
    const x = toX(scheduled.start)
    const barWidth = Math.max(2, toX(scheduled.end) - x)

    if (planned) {
      const from = toX(parseDate(planned.start) ?? 0)
      const to = toX(parseEndDate(planned.end) ?? 0)

      body.push(
        rect(from, top + ROW_HEIGHT - 5, Math.max(2, to - from), 3, { fill: COLORS.baseline }),
      )
    }

    if (scheduled.isMilestone) {
      body.push({
        type: 'path',
        commands: [
          ['M', x, middle - 8],
          ['L', x + 8, middle],
          ['L', x, middle + 8],
          ['L', x - 8, middle],
          ['Z'],
        ],
        fill: color,
        opacity,
      })
    } else if (scheduled.isSummary) {
      body.push(
        rect(x, middle - 4, barWidth, 5, { fill: color, opacity }),
        ...[x, x + barWidth].map(
          (edge, index): GanttShape => ({
            type: 'path',
            commands: [
              ['M', edge, middle - 4],
              ['L', edge + (index === 0 ? 6 : -6), middle - 4],
              ['L', edge, middle + 6],
              ['Z'],
            ],
            fill: color,
            opacity,
          }),
        ),
      )
    } else {
      const segments = scheduled.segments ?? [scheduled]
      let rest =
        (segments.reduce((sum, segment) => sum + toX(segment.end) - toX(segment.start), 0) *
          scheduled.progress) /
        100

      if (segments.length > 1 && !scheduled.isRecurring) {
        body.push(line(x, middle, x + barWidth, middle, { stroke: color, dash: [3, 3] }))
      }

      segments.forEach((segment) => {
        const from = toX(segment.start)
        const size = Math.max(2, toX(segment.end) - from)
        const done = Math.min(size, rest)

        rest -= done
        body.push(rect(from, middle - 8, size, 16, { fill: color, opacity: opacity ?? 0.45 }, 3))

        if (done > 0.5) {
          body.push(rect(from, middle - 8, done, 16, { fill: color, opacity }, 3))
        }
      })
    }

    if (features.labels) {
      body.push({
        type: 'text',
        x: x + (scheduled.isMilestone ? 20 : barWidth + 14),
        y: middle + 3.5,
        text: fitText(task.name, Math.max(0, width - x - barWidth - 14), 10),
        size: 10,
        color: COLORS.muted,
      })
    }
  }

  rows.forEach((row, index) => {
    const top = index * ROW_HEIGHT
    const isBold = row.type === 'group' || row.scheduled.isSummary
    let position = 0

    body.push(
      line(0, top + ROW_HEIGHT, width, top + ROW_HEIGHT, {
        stroke: COLORS.border,
        strokeWidth: 0.5,
      }),
    )
    columns.forEach((column) => {
      const text =
        row.type === 'task'
          ? getCellText(column, row.task, context)
          : column.id === 'name'
            ? row.label
            : ''
      const indent = column.id === 'name' && row.type === 'task' ? row.level * 14 : 0
      const fitted = fitText(text, column.width - 14 - indent, FONT_SIZE, isBold)

      if (fitted) {
        const isEnd = column.align === 'end'

        body.push({
          type: 'text',
          x: position + (isEnd ? column.width - 8 : 8 + indent),
          y: top + ROW_HEIGHT / 2 + 4,
          text: fitted,
          size: FONT_SIZE,
          bold: isBold,
          color: COLORS.text,
          ...(isEnd ? { anchor: 'end' as const } : {}),
        })
      }

      position += column.width
    })

    if (row.type === 'task' && row.scheduled.scheduled) {
      drawTask(row, top)
    }
  })
  body.push(line(tableWidth, 0, tableWidth, bodyHeight, { stroke: COLORS.border }))

  const scene: GanttScene = {
    width,
    header,
    headerHeight,
    body,
    bodyHeight,
    rowHeight: ROW_HEIGHT,
    title: options.name,
  }

  return options.rtl
    ? { ...scene, header: mirrorShapes(header, width), body: mirrorShapes(body, width) }
    : scene
}

/** Creates a file of the plan. `png` needs a browser, all other formats work anywhere. */
export async function exportGantt<TData>(
  gantt: GanttController<TData>,
  format: GanttExportFormat,
  options: GanttExportOptions = {},
): Promise<GanttFile> {
  const { name = 'plan' } = options
  const { data, schedule, project } = gantt

  // Loaded when needed, most visitors of a chart never create a file.
  const createContent = async (): Promise<GanttFile['content']> => {
    switch (format) {
      case 'json':
        return serializeGantt(data.value)
      case 'csv':
        return toCsv(createGanttTable(gantt, options), options.csv)
      case 'xlsx':
        return (await import('./core/io/xlsx')).toXlsx([createGanttTable(gantt, options)])
      case 'xml':
        return (await import('./core/io/msproject')).toProjectXml(data.value, schedule.value, {
          name,
          project: project.value,
        })
      case 'ics':
        return (await import('./core/io/ics')).toIcs(data.value, schedule.value, name)
      case 'svg':
        return (await import('./core/io/svg')).sceneToSvg(createGanttScene(gantt, options))
      case 'png':
        return (await import('./core/io/svg')).sceneToPng(
          createGanttScene(gantt, options),
          options.scale,
        )
      case 'pdf':
        return (await import('./core/io/pdf')).sceneToPdf(createGanttScene(gantt, options), options)
    }
  }

  return { name: `${name}.${format}`, type: TYPES[format], content: await createContent() }
}

/** Offers a file as a download. */
export function downloadGanttFile({ name, type, content }: GanttFile) {
  // Excel only recognizes the encoding of a CSV file by this mark.
  const parts = type === TYPES.csv ? ['\uFEFF', content as string] : [content as BlobPart]
  const url = URL.createObjectURL(new Blob(parts, { type }))
  const link = document.createElement('a')

  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/** Opens the print dialog of the browser with the chart on pages of its size. */
export async function printGantt<TData>(
  gantt: GanttController<TData>,
  options: GanttExportOptions = {},
): Promise<void> {
  const { sceneToSvg } = await import('./core/io/svg')
  const svg = sceneToSvg(createGanttScene(gantt, options))
  const { paper = 'a3', orientation = 'landscape' } = options
  const frame = document.createElement('iframe')

  frame.setAttribute('aria-hidden', 'true')
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0;visibility:hidden'
  document.body.append(frame)

  const { contentDocument, contentWindow } = frame

  contentDocument!.title = options.name ?? document.title
  contentDocument!.head.insertAdjacentHTML(
    'beforeend',
    `<style>@page{size:${paper} ${orientation};margin:10mm}body{margin:0}svg{width:100%;height:auto}</style>`,
  )
  contentDocument!.body.innerHTML = svg

  await new Promise<void>((resolve) => {
    // Without a dialog, for example in a test, nothing would remove the frame.
    const timer = setTimeout(resolve, 60_000)

    contentWindow!.addEventListener('afterprint', () => {
      clearTimeout(timer)
      resolve()
    })
    contentWindow!.focus()
    contentWindow!.print()
  })
  frame.remove()
}
