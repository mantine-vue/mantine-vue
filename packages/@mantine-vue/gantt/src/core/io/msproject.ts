import type {
  GanttAssignment,
  GanttBaseline,
  GanttCalendar,
  GanttCalendarException,
  GanttConstraintType,
  GanttDataset,
  GanttDependencyType,
  GanttProject,
  GanttResource,
  GanttSchedule,
  GanttTask,
  GanttTimeUnit,
  GanttWorkInterval,
} from '../../types'
import { DEFAULT_CALENDAR, parseIntervals } from '../calendar'
import { DAY, formatDate, formatDay, HOUR, MINUTE, parseDate, parseEndDate } from '../date'
import { buildTree } from '../tree'
import { round } from '../utils'
import { childText, escapeXml, findChild, findChildren, parseXml, type XmlElement } from './xml'

const NAMESPACE = 'http://schemas.microsoft.com/project'

const CONSTRAINTS: GanttConstraintType[] = [
  'asap',
  'alap',
  'mso',
  'mfo',
  'snet',
  'snlt',
  'fnet',
  'fnlt',
]
const LINK_TYPES: GanttDependencyType[] = ['FF', 'FS', 'SF', 'SS']
const EFFORT_MODES = ['fixed-units', 'fixed-duration', 'fixed-effort'] as const
const RESOURCE_TYPES = ['material', 'work', 'cost'] as const
const DURATION_FORMATS: Record<GanttTimeUnit, number> = {
  minute: 3,
  hour: 5,
  day: 7,
  week: 9,
  month: 11,
}

type Value = string | number | boolean | null | undefined
type Content = [name: string, value: Value | Content[]][]

function write(name: string, value: Value | Content[]): string {
  if (value === null || value === undefined) {
    return ''
  }

  if (Array.isArray(value)) {
    return `<${name}>${(value as unknown as Content).map(([key, item]) => write(key, item as Value)).join('')}</${name}>`
  }

  return `<${name}>${typeof value === 'boolean' ? Number(value) : escapeXml(value)}</${name}>`
}

const list = (content: Content) => content as unknown as Content[]

const toTimestamp = (time: number | null) => (time === null ? undefined : `${formatDate(time)}:00`)

const toDuration = (time: number) => {
  const minutes = Math.round(time / MINUTE)

  return `PT${Math.floor(minutes / 60)}H${minutes % 60}M0S`
}

/** Amounts of money are stored in hundredths. */
const toMoney = (value: number | null | undefined) => (value ? Math.round(value * 100) : undefined)

function writeWorkingTimes(hours: readonly GanttWorkInterval[]): Content {
  const intervals = parseIntervals(hours)
  const toTime = (time: number) => (time === DAY ? '00:00:00' : `${formatDate(time).slice(11)}:00`)

  return [
    ['DayWorking', intervals.length > 0],
    ...(intervals.length > 0
      ? ([
          [
            'WorkingTimes',
            list(
              intervals.map(([start, end]) => [
                'WorkingTime',
                list([
                  ['FromTime', toTime(start)],
                  ['ToTime', toTime(end)],
                ]),
              ]),
            ),
          ],
        ] as Content)
      : []),
  ]
}

/** Repeating exceptions are written out for the years of the plan. */
function expandYears(exception: GanttCalendarException, years: readonly number[]) {
  const move = (date: string, year: number) => `${String(year).padStart(4, '0')}${date.slice(4)}`
  const { start, end = start } = exception
  const wraps = end.slice(5) < start.slice(5)

  return exception.yearly
    ? years
        .map((year) => ({
          ...exception,
          start: move(start, year),
          end: move(end, wraps ? year + 1 : year),
        }))
        .filter((item) => parseDate(item.start) !== null && parseDate(item.end) !== null)
    : [{ ...exception, end }]
}

export interface GanttProjectFileOptions {
  name?: string
  project?: Partial<GanttProject>
}

/** Writes the XML format of Microsoft Project. */
export function toProjectXml(
  data: GanttDataset<any>,
  schedule: GanttSchedule,
  { name = 'Project', project = {} }: GanttProjectFileOptions = {},
): string {
  const tree = buildTree(data.tasks)
  const start = schedule.start ?? parseDate(project.start) ?? 0
  const end = schedule.end ?? start
  const firstYear = new Date(start).getUTCFullYear()
  const years = Array.from(
    { length: new Date(end).getUTCFullYear() - firstYear + 2 },
    (_, index) => firstYear + index,
  )
  const calendars = data.calendars.some(({ id }) => id === project.calendarId)
    ? data.calendars
    : [{ ...DEFAULT_CALENDAR, id: '' }, ...data.calendars]
  const calendarIds = new Map(calendars.map(({ id }, index) => [id, index + 1]))
  const projectCalendar = calendars.find(({ id }) => id === (project.calendarId ?? ''))!
  const resourceIds = new Map(data.resources.map(({ id }, index) => [id, index + 1]))
  const taskIds = new Map<string, number>()
  const hoursPerDay = projectCalendar.hoursPerDay ?? 8

  let nextId = 1

  // Occurrences of a recurring task are written as tasks of their own.
  tree.ordered.forEach(({ id }) => {
    const scheduled = schedule.tasks.get(id)

    taskIds.set(id, nextId)
    nextId += 1 + (scheduled?.isRecurring ? (scheduled.segments?.length ?? 0) : 0)
  })

  const linked = new Set(data.dependencies.map(({ to }) => to))

  const writeCalendar = (calendar: GanttCalendar): Content => [
    ['UID', calendarIds.get(calendar.id)],
    ['Name', calendar.name],
    ['IsBaseCalendar', !calendar.parentId],
    ['BaseCalendarUID', calendarIds.get(calendar.parentId ?? '\0') ?? -1],
    [
      'WeekDays',
      calendar.week || !calendar.parentId
        ? list(
            Array.from({ length: 7 }, (_, day) => [
              'WeekDay',
              list([
                ['DayType', day + 1],
                ...writeWorkingTimes((calendar.week ?? DEFAULT_CALENDAR.week!)[day] ?? []),
              ]),
            ]),
          )
        : undefined,
    ],
    [
      'Exceptions',
      calendar.exceptions?.length
        ? list(
            calendar.exceptions
              .flatMap((exception) => expandYears(exception, years))
              .map((exception) => [
                'Exception',
                list([
                  ['EnteredByOccurrences', false],
                  [
                    'TimePeriod',
                    list([
                      ['FromDate', `${exception.start.slice(0, 10)}T00:00:00`],
                      ['ToDate', `${exception.end!.slice(0, 10)}T23:59:00`],
                    ]),
                  ],
                  ['Name', exception.name],
                  ['Type', exception.weekdays ? 6 : 1],
                  ['Period', exception.weekdays ? 1 : undefined],
                  ['DaysOfWeek', exception.weekdays?.reduce((sum, day) => sum + 2 ** day, 0)],
                  ...writeWorkingTimes(exception.hours ?? []),
                ]),
              ]),
          )
        : undefined,
    ],
  ]

  const tasks: Content = []

  tree.ordered.forEach((task) => {
    const scheduled = schedule.tasks.get(task.id)!
    const uid = taskIds.get(task.id)!
    const level = tree.levels.get(task.id)! + 1
    const wbs = tree.wbs.get(task.id)!
    const isSummary = scheduled.isSummary || scheduled.isRecurring
    const type = task.constraint?.type
    // Without predecessors, Microsoft Project moves tasks to the start of the project.
    const isPinned =
      !isSummary &&
      !scheduled.isManual &&
      scheduled.scheduled &&
      (!type || type === 'asap') &&
      !linked.has(task.id) &&
      scheduled.start > start
    const constraint = isPinned ? 'snet' : (type ?? 'asap')
    const date = isPinned
      ? scheduled.start
      : ['fnet', 'fnlt', 'mfo'].includes(constraint)
        ? parseEndDate(task.constraint?.date)
        : parseDate(task.constraint?.date)

    tasks.push([
      'Task',
      list([
        ['UID', uid],
        ['ID', uid],
        ['Name', task.name],
        ['Active', !scheduled.isInactive],
        ['Manual', scheduled.isManual],
        ['Type', EFFORT_MODES.indexOf(task.effortMode ?? 'fixed-duration')],
        ['IsNull', false],
        ['WBS', wbs],
        ['OutlineNumber', wbs],
        ['OutlineLevel', level],
        ['Priority', task.priority ?? 500],
        ...((scheduled.scheduled
          ? [
              ['Start', toTimestamp(scheduled.start)],
              ['Finish', toTimestamp(scheduled.end)],
            ]
          : []) as Content),
        ['Duration', toDuration(scheduled.duration)],
        ['DurationFormat', DURATION_FORMATS[task.durationUnit ?? 'day']],
        ['Work', toDuration(scheduled.effort)],
        ['EffortDriven', task.effortMode === 'fixed-effort'],
        ['Recurring', scheduled.isRecurring],
        ['Milestone', scheduled.isMilestone],
        ['Summary', isSummary],
        ['Critical', scheduled.critical],
        ['FixedCost', toMoney(task.fixedCost)],
        ['PercentComplete', Math.round(scheduled.progress)],
        ['Cost', toMoney(scheduled.cost)],
        ['ActualStart', toTimestamp(parseDate(task.actualStart))],
        ['ActualFinish', toTimestamp(parseEndDate(task.actualEnd))],
        [
          'ConstraintType',
          CONSTRAINTS.indexOf(date === null && constraint !== 'alap' ? 'asap' : constraint),
        ],
        ['CalendarUID', calendarIds.get(task.calendarId ?? '\0') ?? -1],
        ['ConstraintDate', toTimestamp(date)],
        ['Deadline', toTimestamp(scheduled.deadline)],
        ['LevelingDelay', task.levelingDelay ? Math.round(task.levelingDelay * 600) : undefined],
        ['LevelingDelayFormat', task.levelingDelay ? 7 : undefined],
        ['IgnoreResourceCalendar', !!task.ignoreResourceCalendars],
        ['Notes', task.note || undefined],
        ...data.dependencies
          .filter(({ to, from, inactive }) => to === task.id && !inactive && taskIds.has(from))
          .map((dependency): Content[number] => {
            const { lag = 0, lagUnit = 'day', lagElapsed } = dependency
            const minutes = lagElapsed
              ? { minute: 1, hour: 60, day: 1440, week: 10_080, month: 43_200 }[lagUnit]
              : {
                  minute: 1,
                  hour: 60,
                  day: hoursPerDay * 60,
                  week: hoursPerDay * 60 * (projectCalendar.daysPerWeek ?? 5),
                  month: hoursPerDay * 60 * (projectCalendar.daysPerMonth ?? 20),
                }[lagUnit]

            return [
              'PredecessorLink',
              list([
                ['PredecessorUID', taskIds.get(dependency.from)],
                ['Type', LINK_TYPES.indexOf(dependency.type ?? 'FS')],
                ['CrossProject', false],
                ['LinkLag', Math.round(lag * minutes * 10)],
                ['LagFormat', DURATION_FORMATS[lagUnit] + (lagElapsed ? 1 : 0)],
              ]),
            ]
          }),
        ...data.baselines.slice(0, 11).flatMap((baseline, index): Content => {
          const planned = baseline.tasks[task.id]

          return planned
            ? [
                [
                  'Baseline',
                  list([
                    ['Number', index],
                    ['Start', toTimestamp(parseDate(planned.start))],
                    ['Finish', toTimestamp(parseEndDate(planned.end))],
                    ['Duration', toDuration(planned.duration * HOUR)],
                    ['DurationFormat', 7],
                    ['Work', toDuration(planned.effort * HOUR)],
                    ['Cost', toMoney(planned.cost)],
                  ]),
                ],
              ]
            : []
        }),
      ]),
    ])

    if (scheduled.isRecurring) {
      scheduled.segments?.forEach((segment, index) =>
        tasks.push([
          'Task',
          list([
            ['UID', uid + index + 1],
            ['ID', uid + index + 1],
            ['Name', `${task.name} ${index + 1}`],
            ['Active', !scheduled.isInactive],
            ['Manual', false],
            ['Type', 1],
            ['IsNull', false],
            ['WBS', `${wbs}.${index + 1}`],
            ['OutlineNumber', `${wbs}.${index + 1}`],
            ['OutlineLevel', level + 1],
            ['Start', toTimestamp(segment.start)],
            ['Finish', toTimestamp(segment.end)],
            ['Duration', toDuration(scheduled.duration)],
            ['DurationFormat', DURATION_FORMATS[task.durationUnit ?? 'day']],
            ['Milestone', false],
            ['Summary', false],
            ['ConstraintType', 4],
            ['ConstraintDate', toTimestamp(segment.start)],
          ]),
        ]),
      )
    }
  })

  const content: Content = [
    ['SaveVersion', 14],
    ['Name', `${name}.xml`],
    ['Title', name],
    ['ScheduleFromStart', project.direction !== 'backward'],
    ['StartDate', toTimestamp(start)],
    ['FinishDate', toTimestamp(end)],
    ['CalendarUID', calendarIds.get(projectCalendar.id)],
    ['MinutesPerDay', hoursPerDay * 60],
    ['MinutesPerWeek', hoursPerDay * 60 * (projectCalendar.daysPerWeek ?? 5)],
    ['DaysPerMonth', projectCalendar.daysPerMonth ?? 20],
    ['StatusDate', toTimestamp(parseDate(project.statusDate))],
    ['Calendars', list(calendars.map((calendar) => ['Calendar', list(writeCalendar(calendar))]))],
    ['Tasks', list(tasks)],
    [
      'Resources',
      list(
        data.resources.map((resource) => [
          'Resource',
          list([
            ['UID', resourceIds.get(resource.id)],
            ['ID', resourceIds.get(resource.id)],
            ['Name', resource.name],
            // Cost resources are material resources with a flag.
            ['Type', (resource.type ?? 'work') === 'work' ? 1 : 0],
            ['IsNull', false],
            ['MaterialLabel', resource.type === 'material' ? resource.unit : undefined],
            ['Group', resource.group],
            ['MaxUnits', round((resource.capacity ?? 100) / 100, 4)],
            ['StandardRate', resource.rate],
            ['StandardRateFormat', resource.type === 'material' ? 8 : 2],
            ['CostPerUse', toMoney(resource.costPerUse)],
            ['CalendarUID', calendarIds.get(resource.calendarId ?? '\0') ?? -1],
            ['IsCostResource', resource.type === 'cost'],
          ]),
        ]),
      ),
    ],
    [
      'Assignments',
      list(
        data.assignments.flatMap((assignment, index): Content => {
          const scheduled = schedule.tasks.get(assignment.taskId)
          const resource = data.resources.find(({ id }) => id === assignment.resourceId)

          if (!scheduled?.scheduled || !resource) {
            return []
          }

          const units =
            resource.type === 'material'
              ? (assignment.quantity ?? 1)
              : round((assignment.units ?? 100) / 100, 4)

          return [
            [
              'Assignment',
              list([
                ['UID', index + 1],
                ['TaskUID', taskIds.get(assignment.taskId)],
                ['ResourceUID', resourceIds.get(assignment.resourceId)],
                ['Cost', resource.type === 'cost' ? toMoney(assignment.cost) : undefined],
                ['Finish', toTimestamp(scheduled.end)],
                ['Start', toTimestamp(scheduled.start)],
                ['Units', units],
                [
                  'Work',
                  resource.type === 'material'
                    ? toDuration(units * HOUR)
                    : resource.type === 'cost'
                      ? undefined
                      : toDuration((scheduled.duration * (assignment.units ?? 100)) / 100),
                ],
              ]),
            ],
          ]
        }),
      ),
    ],
  ]

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n${write('Project', list(content)).replace('<Project>', `<Project xmlns="${NAMESPACE}">`)}`
}

const toNumber = (text: string | undefined) => {
  const value = Number(text)

  return text === undefined || !Number.isFinite(value) ? undefined : value
}

const fromMoney = (text: string | undefined) => {
  const value = toNumber(text)

  return value ? value / 100 : undefined
}

/** `PT16H30M0S` in ms. */
function fromDuration(text: string | undefined): number | undefined {
  const match =
    /^P(?:(\d+)D)?T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?$/.exec(
      text ?? '',
    )

  return match
    ? Number(match[1] ?? 0) * DAY +
        Number(match[2] ?? 0) * HOUR +
        Number(match[3] ?? 0) * MINUTE +
        Number(match[4] ?? 0) * 1000
    : undefined
}

const fromTimestamp = (text: string | undefined) => {
  const time = parseDate(text)

  return time === null ? undefined : formatDate(time)
}

const readHours = (element: XmlElement): GanttWorkInterval[] =>
  childText(element, 'DayWorking') === '0'
    ? []
    : findChildren(findChild(element, 'WorkingTimes'), 'WorkingTime').flatMap((time) => {
        const from = childText(time, 'FromTime')?.slice(0, 5)
        const to = childText(time, 'ToTime')?.slice(0, 5)

        return from && to ? [`${from}-${to}`] : []
      })

function readCalendar(
  element: XmlElement,
  settings: Pick<GanttCalendar, 'hoursPerDay' | 'daysPerWeek' | 'daysPerMonth'>,
): GanttCalendar {
  const parentId = childText(element, 'BaseCalendarUID')
  const exceptions: GanttCalendarException[] = []
  const week: Partial<Record<number, GanttWorkInterval[]>> = {}

  const readPeriod = (item: XmlElement) => {
    const period = findChild(item, 'TimePeriod')
    const start = parseDate(childText(period, 'FromDate'))
    const end = parseDate(childText(period, 'ToDate'))

    return start === null ? null : { start: formatDay(start), end: formatDay(end ?? start) }
  }

  findChildren(findChild(element, 'WeekDays'), 'WeekDay').forEach((day) => {
    const type = toNumber(childText(day, 'DayType')) ?? 0
    const period = readPeriod(day)

    if (type > 0) {
      week[type - 1] = readHours(day)
    } else if (period) {
      // Older files keep exceptions here, newer ones repeat them below.
      exceptions.push({ ...period, hours: readHours(day) })
    }
  })

  const detailed = findChildren(findChild(element, 'Exceptions'), 'Exception').flatMap((item) => {
    const period = readPeriod(item)
    const type = toNumber(childText(item, 'Type'))
    const mask = toNumber(childText(item, 'DaysOfWeek')) ?? 0

    if (!period) {
      return []
    }

    const isYearly = type === 2
    const month = toNumber(childText(item, 'Month'))
    const monthDay = toNumber(childText(item, 'MonthDay'))
    const day =
      isYearly && month !== undefined && monthDay
        ? `${period.start.slice(0, 4)}-${String(month + 1).padStart(2, '0')}-${String(monthDay).padStart(2, '0')}`
        : null

    return [
      {
        ...(day && parseDate(day) !== null ? { start: day, end: day, yearly: true } : period),
        name: childText(item, 'Name'),
        hours: readHours(item),
        ...(type === 6 && mask > 0
          ? { weekdays: [0, 1, 2, 3, 4, 5, 6].filter((weekday) => mask & (2 ** weekday)) }
          : {}),
      },
    ]
  })

  return {
    id: childText(element, 'UID')!,
    name: childText(element, 'Name') ?? '',
    parentId: parentId && Number(parentId) > 0 ? parentId : null,
    ...(Object.keys(week).length > 0 ? { week } : {}),
    exceptions: detailed.length > 0 ? detailed : exceptions,
    ...settings,
  }
}

export interface GanttProjectFile {
  data: GanttDataset
  project: Partial<GanttProject>
  name: string
}

/** Reads the XML format of Microsoft Project. */
export function parseProjectXml(source: string): GanttProjectFile {
  const root = parseXml(source)

  if (root.name !== 'Project') {
    throw new Error('The file is not a Microsoft Project XML file')
  }

  const hoursPerDay = (toNumber(childText(root, 'MinutesPerDay')) ?? 480) / 60
  const daysPerWeek = round(
    (toNumber(childText(root, 'MinutesPerWeek')) ?? 2400) / 60 / hoursPerDay,
    4,
  )
  const daysPerMonth = toNumber(childText(root, 'DaysPerMonth')) ?? 20
  const settings = { hoursPerDay, daysPerWeek, daysPerMonth }
  const calendars = findChildren(findChild(root, 'Calendars'), 'Calendar').map((element) =>
    readCalendar(element, settings),
  )

  // A derived calendar only contains the days that differ from its base.
  calendars.forEach((calendar) => {
    const base = calendars.find(({ id }) => id === calendar.parentId)

    if (calendar.week && base?.week) {
      calendar.week = { ...base.week, ...calendar.week }
    }
  })

  const calendarIds = new Set(calendars.map(({ id }) => id))
  const units: Record<GanttTimeUnit, number> = {
    minute: MINUTE,
    hour: HOUR,
    day: hoursPerDay * HOUR,
    week: hoursPerDay * daysPerWeek * HOUR,
    month: hoursPerDay * daysPerMonth * HOUR,
  }
  const getUnit = (format: number | undefined): { unit: GanttTimeUnit; elapsed: boolean } => {
    // Formats of estimated durations are 32 higher.
    const base = format === undefined ? 7 : format > 32 ? format - 32 : format
    const elapsed = base % 2 === 0
    const unit = (Object.keys(DURATION_FORMATS) as GanttTimeUnit[]).find(
      (item) => DURATION_FORMATS[item] === (elapsed ? base - 1 : base),
    )

    return { unit: unit ?? 'day', elapsed: elapsed && unit !== undefined }
  }
  const tasks: GanttTask[] = []
  const dependencies: GanttDataset['dependencies'] = []
  const baselines = new Map<number, GanttBaseline>()
  const parents: { id: string; level: number }[] = []

  findChildren(findChild(root, 'Tasks'), 'Task').forEach((element) => {
    const read = (name: string) => childText(element, name)
    const id = read('UID')
    const level = toNumber(read('OutlineLevel')) ?? 1

    // The first task stands for the project itself.
    if (!id || read('IsNull') === '1' || level === 0) {
      return
    }

    while (parents.length > 0 && parents.at(-1)!.level >= level) {
      parents.pop()
    }

    const parentId = parents.at(-1)?.id ?? null

    parents.push({ id, level })

    const isSummary = read('Summary') === '1'
    const { unit, elapsed } = getUnit(toNumber(read('DurationFormat')))
    const duration = fromDuration(read('Duration'))
    const constraint = CONSTRAINTS[toNumber(read('ConstraintType')) ?? 0] ?? 'asap'
    const calendarId = read('CalendarUID')
    const effortMode = EFFORT_MODES[toNumber(read('Type')) ?? 0]
    const priority = toNumber(read('Priority'))
    const task: GanttTask = {
      id,
      name: read('Name') ?? '',
      parentId,
      type: read('Milestone') === '1' && !isSummary ? 'milestone' : 'task',
      start: fromTimestamp(read('Start')),
      end: fromTimestamp(read('Finish')),
      ...(isSummary || elapsed || duration === undefined
        ? {}
        : { duration: round(duration / units[unit], 4), durationUnit: unit }),
      ...(isSummary ? {} : { progress: toNumber(read('PercentComplete')) ?? 0 }),
      ...(read('Manual') === '1' ? { scheduling: 'manual' as const } : {}),
      ...(read('Active') === '0' ? { inactive: true } : {}),
      ...(constraint !== 'asap'
        ? { constraint: { type: constraint, date: fromTimestamp(read('ConstraintDate')) } }
        : {}),
      ...(calendarId && calendarIds.has(calendarId) ? { calendarId } : {}),
      ...(effortMode && effortMode !== 'fixed-duration' && !isSummary ? { effortMode } : {}),
      ...(priority !== undefined && priority !== 500 ? { priority } : {}),
    }

    Object.entries({
      deadline: fromTimestamp(read('Deadline')),
      actualStart: fromTimestamp(read('ActualStart')),
      actualEnd: fromTimestamp(read('ActualFinish')),
      fixedCost: fromMoney(read('FixedCost')),
      note: read('Notes'),
      levelingDelay: (toNumber(read('LevelingDelay')) ?? 0) / 600 || undefined,
      ignoreResourceCalendars: read('IgnoreResourceCalendar') === '1' || undefined,
    }).forEach(([key, value]) => {
      if (value !== undefined) {
        ;(task as any)[key] = value
      }
    })
    tasks.push(task)

    findChildren(element, 'PredecessorLink').forEach((item) => {
      const from = childText(item, 'PredecessorUID')
      const lag = (toNumber(childText(item, 'LinkLag')) ?? 0) / 10
      const format = getUnit(toNumber(childText(item, 'LagFormat')))
      const length = format.elapsed
        ? { minute: 1, hour: 60, day: 1440, week: 10_080, month: 43_200 }[format.unit]
        : units[format.unit] / MINUTE

      if (from) {
        dependencies.push({
          id: `${from}-${id}`,
          from,
          to: id,
          type: LINK_TYPES[toNumber(childText(item, 'Type')) ?? 1] ?? 'FS',
          ...(lag === 0
            ? {}
            : {
                lag: round(lag / length, 4),
                lagUnit: format.unit,
                ...(format.elapsed ? { lagElapsed: true } : {}),
              }),
        })
      }
    })

    findChildren(element, 'Baseline').forEach((item) => {
      const number = toNumber(childText(item, 'Number')) ?? 0
      const start = fromTimestamp(childText(item, 'Start'))
      const end = fromTimestamp(childText(item, 'Finish'))

      if (!start || !end) {
        return
      }

      const baseline = baselines.get(number) ?? {
        id: `baseline-${number}`,
        name: number === 0 ? 'Baseline' : `Baseline ${number}`,
        createdAt: new Date(0).toISOString(),
        tasks: {},
      }

      baseline.tasks[id] = {
        start,
        end,
        duration: (fromDuration(childText(item, 'Duration')) ?? 0) / HOUR,
        progress: 0,
        cost: fromMoney(childText(item, 'Cost')) ?? 0,
        effort: (fromDuration(childText(item, 'Work')) ?? 0) / HOUR,
      }
      baselines.set(number, baseline)
    })
  })

  const ids = new Set(tasks.map(({ id }) => id))
  const resources = findChildren(findChild(root, 'Resources'), 'Resource').flatMap(
    (element): GanttResource[] => {
      const read = (name: string) => childText(element, name)
      const id = read('UID')
      const name = read('Name')

      // Files contain an empty resource for work nobody is assigned to.
      if (!id || !name || read('IsNull') === '1') {
        return []
      }

      const type =
        read('IsCostResource') === '1'
          ? 'cost'
          : (RESOURCE_TYPES[toNumber(read('Type')) ?? 1] ?? 'work')
      const calendarId = read('CalendarUID')
      const capacity = toNumber(read('MaxUnits'))

      return [
        {
          id,
          name,
          type,
          ...(type === 'work' && capacity !== undefined ? { capacity: round(capacity * 100) } : {}),
          ...(toNumber(read('StandardRate')) ? { rate: toNumber(read('StandardRate')) } : {}),
          ...(fromMoney(read('CostPerUse')) ? { costPerUse: fromMoney(read('CostPerUse')) } : {}),
          ...(read('Group') ? { group: read('Group') } : {}),
          ...(read('MaterialLabel') ? { unit: read('MaterialLabel') } : {}),
          ...(calendarId && calendarIds.has(calendarId) ? { calendarId } : {}),
        },
      ]
    },
  )
  const resourceTypes = new Map(resources.map(({ id, type }) => [id, type]))
  const assignments = findChildren(findChild(root, 'Assignments'), 'Assignment').flatMap(
    (element, index): GanttAssignment[] => {
      const taskId = childText(element, 'TaskUID') ?? ''
      const resourceId = childText(element, 'ResourceUID') ?? ''
      const type = resourceTypes.get(resourceId)
      const units = toNumber(childText(element, 'Units')) ?? 1

      return ids.has(taskId) && type
        ? [
            {
              id: childText(element, 'UID') ?? `${index}`,
              taskId,
              resourceId,
              ...(type === 'work'
                ? { units: round(units * 100) }
                : type === 'material'
                  ? { quantity: units }
                  : { cost: fromMoney(childText(element, 'Cost')) ?? 0 }),
            },
          ]
        : []
    },
  )
  const calendarId = childText(root, 'CalendarUID')
  const isBackward = childText(root, 'ScheduleFromStart') === '0'

  return {
    name: childText(root, 'Title') ?? childText(root, 'Name') ?? '',
    data: {
      tasks,
      dependencies: dependencies.filter(({ from }) => ids.has(from)),
      resources,
      assignments,
      calendars,
      projects: [],
      baselines: [...baselines.values()],
    },
    project: {
      ...(isBackward
        ? { direction: 'backward', end: fromTimestamp(childText(root, 'FinishDate')) }
        : { start: fromTimestamp(childText(root, 'StartDate')) }),
      ...(calendarId && calendarIds.has(calendarId) ? { calendarId } : {}),
      ...(childText(root, 'StatusDate')
        ? { statusDate: fromTimestamp(childText(root, 'StatusDate')) }
        : {}),
    },
  }
}
