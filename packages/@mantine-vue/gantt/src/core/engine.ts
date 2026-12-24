import type {
  GanttAssignment,
  GanttConflict,
  GanttDataset,
  GanttDependency,
  GanttProject,
  GanttSchedule,
  GanttScheduledTask,
  GanttTask,
  GanttTaskTypeOption,
} from '../types'
import { CalendarRegistry, type WorkCalendar } from './calendar'
import { DAY, HOUR, MINUTE, parseDate, parseEndDate } from './date'
import { expandRecurrence } from './recurrence'
import { buildTree, type GanttTree } from './tree'
import { groupBy, isMilestoneType, toIdMap } from './utils'

export interface GanttScheduleOptions {
  /** Settings of tasks that do not belong to one of the projects. */
  project?: Partial<GanttProject>

  /** Additional types of tasks, of which some may be milestones. */
  taskTypes?: readonly GanttTaskTypeOption[]

  /** Reused when the tasks did not change since it was built. */
  tree?: GanttTree

  /** Reused when the calendars did not change since it was built. */
  registry?: CalendarRegistry

  /** Unchanged tasks keep their object, so that comparing by reference is enough. */
  previous?: GanttSchedule

  /** Schedules tasks that are ready at the same time by rank instead of their order. */
  compare?: (a: GanttTask, b: GanttTask) => number

  /** Chooses a later start for a task that was just placed. Replaces leveling delays. */
  place?: (
    task: GanttTask,
    start: number,
    context: { getSpan: (start: number) => GanttSpan; calendar: WorkCalendar },
  ) => number
}

export interface GanttSpan {
  start: number
  end: number
  segments: { start: number; end: number }[] | null
}

interface ProjectState {
  id: string | null
  start: number | null
  end: number | null
  backward: boolean
  calendarId: string | null
  criticalSlack: number

  /** First start of the tasks that do not wait for others. */
  first: number | null

  /** Last end of its tasks. */
  finish: number
}

interface Link {
  dependency: GanttDependency
  from: Node
  to: Node
  type: 'FS' | 'SS' | 'FF' | 'SF'
  lag: number
  active: boolean
}

interface Node extends GanttSpan {
  task: GanttTask
  index: number
  parent: Node | null
  children: Node[]
  isSummary: boolean
  isMilestone: boolean
  isManual: boolean
  isInactive: boolean
  project: ProjectState
  calendar: WorkCalendar
  duration: number

  /** Work and gaps of a split task in turn. */
  pattern: number[] | null
  ownStart: number | null
  ownEnd: number | null
  scheduled: boolean
  incoming: Link[]
  outgoing: Link[]

  /** Whether dependencies of the task or its summary tasks decide about the start. */
  linked: boolean

  /** Whether children of the task were not loaded yet. */
  isUnloaded: boolean

  /** Whether something that was not loaded decides about the start too. */
  isIncomplete: boolean

  /** Dates that summary tasks pass on to their children. */
  lower: number
  upper: number
  lateUpper: number
  freeUpper: number
  earlyStart: number
  earlyEnd: number
  lateStart: number
  lateEnd: number
  totalSlack: number
  freeSlack: number
  progress: number
  effort: number
  cost: number
  actualCost: number
}

const FIXED_CONSTRAINTS = ['snet', 'fnet', 'mso', 'mfo']

/** Differences below a minute come from rounding. */
const TOLERANCE = MINUTE / 2

const isFinishConstraint = (type: string) => ['fnet', 'fnlt', 'mfo'].includes(type)

const getConstraintDate = ({ constraint }: GanttTask) =>
  !constraint?.date
    ? null
    : isFinishConstraint(constraint.type)
      ? parseEndDate(constraint.date)
      : parseDate(constraint.date)

/** Moves a date of the predecessor by the lag of a dependency. */
const addLag = (time: number, { dependency, lag, to }: Link) =>
  lag === 0 ? time : dependency.lagElapsed ? time + lag : to.calendar.add(time, lag)

const subtractLag = (time: number, { dependency, lag, to }: Link) =>
  lag === 0 ? time : dependency.lagElapsed ? time - lag : to.calendar.subtract(time, lag)

/** Dates of a task that starts at a time. */
function spanFrom(node: Node, time: number): GanttSpan {
  const { calendar, duration, pattern, task } = node

  if (duration === 0) {
    return { start: time, end: time, segments: null }
  }

  const start = calendar.next(time)

  if (task.recurrence) {
    const segments: { start: number; end: number }[] = []

    expandRecurrence(
      start,
      task.recurrence,
      (day) => calendar.getDayLength(Math.floor(day / DAY)) > 0,
    ).forEach((occurrence) => {
      const from = calendar.next(occurrence)

      if (from >= (segments.at(-1)?.end ?? -Infinity)) {
        segments.push({ start: from, end: calendar.add(from, duration) })
      }
    })

    return segments.length > 0
      ? { start: segments[0].start, end: segments.at(-1)!.end, segments }
      : { start, end: calendar.add(start, duration), segments: null }
  }

  if (!pattern) {
    return { start, end: calendar.add(start, duration), segments: null }
  }

  const segments: { start: number; end: number }[] = []
  let from = start

  for (let index = 0; index < pattern.length; index += 2) {
    const end = calendar.add(from, pattern[index])

    segments.push({ start: from, end })
    from = calendar.next(calendar.add(end, pattern[index + 1] ?? 0))
  }

  return { start, end: segments.at(-1)!.end, segments }
}

/** Valid parts of a split task in the order of time. */
function parseSegments(task: GanttTask): { start: number; end: number }[] {
  return (task.segments ?? [])
    .flatMap((segment) => {
      const start = parseDate(segment.start)
      const end = parseEndDate(segment.end)

      return start !== null && end !== null && end > start ? [{ start, end }] : []
    })
    .sort((a, b) => a.start - b.start)
}

/** Dates of a task that ends at a time. */
function spanTo(node: Node, time: number): GanttSpan {
  const { calendar, duration, pattern, task } = node

  if (duration === 0) {
    return { start: time, end: time, segments: null }
  }

  if (task.recurrence) {
    // Occurrences follow the start, so the whole series moves by the same time.
    const current = spanFrom(node, node.ownStart ?? time)

    return spanFrom(node, current.start + Math.min(0, time - current.end))
  }

  const total = pattern ? pattern.reduce((sum, value) => sum + value, 0) : duration

  return spanFrom(node, calendar.subtract(time, total))
}

function getPattern(
  task: GanttTask,
  segments: readonly { start: number; end: number }[],
  calendar: WorkCalendar,
  duration: number | null,
) {
  if (segments.length < 2 || task.recurrence) {
    return null
  }

  const pattern = segments.flatMap(({ start, end }, index) => {
    const next = segments[index + 1]

    return [
      calendar.between(start, end),
      ...(next ? [Math.max(0, calendar.between(end, next.start))] : []),
    ]
  })

  if (duration !== null) {
    // A changed duration is taken from or added to the last parts.
    let rest = duration - pattern.reduce((sum, value, index) => sum + (index % 2 ? 0 : value), 0)

    while (rest < 0 && pattern.length > 1 && pattern.at(-1)! + rest <= 0) {
      rest += pattern.at(-1)!
      pattern.splice(-2)
    }

    pattern[pattern.length - 1] += rest
  }

  return pattern.length > 1 && pattern.every((value) => value >= 0) ? pattern : null
}

function createProjects(data: GanttDataset, fallback: Partial<GanttProject> = {}) {
  const toState = (project: Partial<GanttProject>): ProjectState => ({
    id: project.id ?? null,
    start: parseDate(project.start),
    end: parseEndDate(project.end),
    backward: project.direction === 'backward',
    calendarId: project.calendarId ?? fallback.calendarId ?? null,
    criticalSlack: project.criticalSlack ?? fallback.criticalSlack ?? 0,
    first: null,
    finish: -Infinity,
  })
  const states = new Map(data.projects.map((project) => [project.id, toState(project)]))

  return { states, fallback: toState({ ...fallback, id: undefined }) }
}

function createNodes(
  data: GanttDataset,
  tree: GanttTree,
  registry: CalendarRegistry,
  options: GanttScheduleOptions,
) {
  const projects = createProjects(data, options.project)
  const resources = toIdMap(data.resources)
  const assignments = groupBy(data.assignments, ({ taskId }) => taskId)
  const nodes = new Map<string, Node>()

  tree.ordered.forEach((task, index) => {
    const parentId = tree.parents.get(task.id)
    const parent = parentId ? nodes.get(parentId)! : null
    const project =
      projects.states.get(task.projectId ?? '') ?? parent?.project ?? projects.fallback
    const isSummary = tree.children.has(task.id)
    const calendarId = registry.has(task.calendarId) ? task.calendarId : project.calendarId
    const calendar =
      isSummary || task.ignoreResourceCalendars
        ? registry.get(calendarId)
        : registry.combine(
            calendarId,
            (assignments.get(task.id) ?? []).flatMap(({ resourceId }) => {
              const resource = resources.get(resourceId)

              return resource && (resource.type ?? 'work') === 'work'
                ? // Somebody without own hours works whenever the project does.
                  [registry.has(resource.calendarId) ? resource.calendarId : (calendarId ?? '')]
                : []
            }),
          )
    const isMilestone =
      !isSummary && (isMilestoneType(task.type, options.taskTypes) || task.duration === 0)
    const segments = parseSegments(task)
    const ownStart = parseDate(task.start) ?? segments[0]?.start ?? null
    const ownEnd = parseEndDate(task.end) ?? segments.at(-1)?.end ?? null
    const given =
      typeof task.duration === 'number' && Number.isFinite(task.duration)
        ? Math.max(0, task.duration) * calendar.getUnitLength(task.durationUnit ?? 'day')
        : null
    const pattern = isMilestone ? null : getPattern(task, segments, calendar, given)
    const duration = isMilestone
      ? 0
      : pattern
        ? pattern.reduce((sum, value, position) => sum + (position % 2 ? 0 : value), 0)
        : (given ??
          (ownStart !== null && ownEnd !== null
            ? Math.max(0, calendar.between(ownStart, ownEnd))
            : calendar.getUnitLength('day')))
    const node: Node = {
      task,
      index,
      parent,
      children: [],
      isSummary,
      isMilestone,
      isManual: task.scheduling === 'manual',
      isInactive: !!task.inactive || !!parent?.isInactive,
      project,
      calendar,
      duration,
      pattern,
      ownStart: isMilestone ? (ownStart ?? parseDate(task.end)) : ownStart,
      ownEnd,
      scheduled: false,
      incoming: [],
      outgoing: [],
      start: 0,
      end: 0,
      segments: null,
      linked: false,
      isUnloaded: !!task.hasChildren && !isSummary,
      isIncomplete: !!task.hasChildren && !isSummary,
      lower: -Infinity,
      upper: Infinity,
      lateUpper: Infinity,
      freeUpper: Infinity,
      earlyStart: 0,
      earlyEnd: 0,
      lateStart: 0,
      lateEnd: 0,
      totalSlack: 0,
      freeSlack: 0,
      progress: Math.min(100, Math.max(0, task.progress ?? 0)),
      effort: 0,
      cost: 0,
      actualCost: 0,
    }

    parent?.children.push(node)
    nodes.set(task.id, node)
  })

  return { nodes, assignments, resources }
}

function createLinks(data: GanttDataset, nodes: Map<string, Node>, conflicts: GanttConflict[]) {
  const links: Link[] = []

  data.dependencies.forEach((dependency) => {
    const from = nodes.get(dependency.from)
    const to = nodes.get(dependency.to)

    // The other task may not have been loaded yet.
    if (!from || !to || from === to) {
      if (to && !from && !dependency.inactive) {
        to.isIncomplete = true
      }

      return
    }

    const type = dependency.type ?? 'FS'
    const isSupported = !to.isSummary || type === 'FS' || type === 'SS'
    const unit = dependency.lagElapsed
      ? { minute: MINUTE, hour: HOUR, day: DAY, week: 7 * DAY, month: 30 * DAY }[
          dependency.lagUnit ?? 'day'
        ]
      : to.calendar.getUnitLength(dependency.lagUnit ?? 'day')
    const link: Link = {
      dependency,
      from,
      to,
      type,
      lag: (dependency.lag ?? 0) * unit,
      active: isSupported && !dependency.inactive && !from.isInactive && !to.isInactive,
    }

    if (!isSupported) {
      conflicts.push({
        id: `unsupported-dependency:${dependency.id}`,
        type: 'unsupported-dependency',
        taskId: to.task.id,
        dependencyId: dependency.id,
      })
    }

    links.push(link)
    from.outgoing.push(link)
    to.incoming.push(link)
  })

  return links
}

/**
 * Orders the tasks so that predecessors come first.
 *
 * A summary task takes part twice. It begins before its children, to pass its own dependencies on
 * to them, and it ends after them, since its dates are made of theirs. Vertices from `count` on
 * stand for the end of a summary task.
 */
function sortNodes(
  ordered: Node[],
  conflicts: GanttConflict[],
  compare: GanttScheduleOptions['compare'],
): number[] {
  const count = ordered.length
  const degrees = new Int32Array(count * 2)
  const getEnd = (node: Node) => (node.isSummary ? node.index + count : node.index)

  const forEachNext = (vertex: number, run: (next: number, link?: Link) => void) => {
    const node = ordered[vertex % count]

    if (node.isSummary && vertex < count) {
      node.children.forEach((child) => run(child.index))
      run(vertex + count)
      return
    }

    node.outgoing.forEach((link) => {
      if (link.active) {
        run(link.to.index, link)
      }
    })

    if (node.parent) {
      run(node.parent.index + count)
    }
  }

  const total = ordered.reduce((sum, node) => sum + (node.isSummary ? 2 : 1), 0)

  ordered.forEach((node) => {
    forEachNext(node.index, (next) => {
      degrees[next] += 1
    })

    if (node.isSummary) {
      forEachNext(node.index + count, (next) => {
        degrees[next] += 1
      })
    }
  })

  const result: number[] = []
  const queue: number[] = ordered.flatMap(({ index }) => (degrees[index] === 0 ? [index] : []))
  const done = new Uint8Array(count * 2)

  const visit = () => {
    while (result.length < queue.length) {
      const position = result.length

      if (compare) {
        // The best of the waiting tasks comes first.
        let best = position

        for (let index = position + 1; index < queue.length; index += 1) {
          if (compare(ordered[queue[index] % count].task, ordered[queue[best] % count].task) < 0) {
            best = index
          }
        }

        ;[queue[position], queue[best]] = [queue[best], queue[position]]
      }

      const vertex = queue[position]

      result.push(vertex)
      done[vertex] = 1
      forEachNext(vertex, (next) => {
        degrees[next] -= 1

        if (degrees[next] === 0) {
          queue.push(next)
        }
      })
    }
  }

  visit()

  if (result.length === total) {
    return result
  }

  const getPrevious = (vertex: number): { vertex: number; link?: Link } => {
    const node = ordered[vertex % count]

    if (vertex >= count) {
      const child = node.children.find((item) => !done[getEnd(item)])

      return { vertex: child ? getEnd(child) : node.index }
    }

    if (node.parent && !done[node.parent.index]) {
      return { vertex: node.parent.index }
    }

    const link = node.incoming.find((item) => item.active && !done[getEnd(item.from)])!

    return { vertex: getEnd(link.from), link }
  }

  while (result.length < total) {
    // Walking backwards from a task that is still waiting always ends in a circle.
    let vertex = ordered
      .flatMap((node) => (node.isSummary ? [node.index, getEnd(node)] : [node.index]))
      .find((item) => !done[item])!
    const path: { vertex: number; link?: Link }[] = []
    const seen = new Map<number, number>()

    while (!seen.has(vertex)) {
      seen.set(vertex, path.length)

      const previous = getPrevious(vertex)

      path.push(previous)
      vertex = previous.vertex
    }

    const circle = path.slice(seen.get(vertex)).flatMap(({ link }) => link ?? [])
    const [link] = circle

    link.active = false
    conflicts.push({
      id: `cycle:${link.dependency.id}`,
      type: 'cycle',
      taskId: link.to.task.id,
      dependencyId: link.dependency.id,
      dependencyIds: circle.map(({ dependency }) => dependency.id),
    })
    degrees[link.to.index] -= 1

    if (degrees[link.to.index] === 0) {
      queue.push(link.to.index)
      visit()
    }
  }

  return result
}

function assign(node: Node, span: GanttSpan) {
  node.start = span.start
  node.end = span.end
  node.segments = span.segments
  node.scheduled = true
}

/** Earliest start the predecessors allow. */
function getEarliestStart(node: Node) {
  let result = node.parent && !node.parent.isManual ? node.parent.lower : -Infinity
  let linked = !!node.parent?.linked && !node.parent.isManual

  node.incoming.forEach((link) => {
    const { from, type, active } = link

    if (!active || !from.scheduled) {
      return
    }

    linked = true

    const time = addLag(type === 'FS' || type === 'FF' ? from.end : from.start, link)

    result = Math.max(
      result,
      type === 'FS' || type === 'SS' || node.isSummary ? time : spanTo(node, time).start,
    )
  })

  return { start: result, linked }
}

function applyConstraint(node: Node, start: number): number {
  const date = getConstraintDate(node.task)

  if (date === null) {
    return start
  }

  const target = isFinishConstraint(node.task.constraint!.type) ? spanTo(node, date).start : date

  switch (node.task.constraint!.type) {
    case 'snet':
    case 'fnet':
      return Math.max(start, target)
    case 'snlt':
    case 'fnlt':
      return Math.min(start, target)
    case 'mso':
    case 'mfo':
      return target
    default:
      return start
  }
}

const isPinned = ({ isManual, task }: Node) => isManual || parseDate(task.actualStart) !== null

function placeEarly(node: Node, place: GanttScheduleOptions['place']) {
  const { task, project, calendar, ownStart, ownEnd } = node
  const { start: earliest, linked } = getEarliestStart(node)
  const actualStart = parseDate(task.actualStart)

  /** Whether `start` already contains the leveling delay, since nothing else decides about it. */
  let isDelayed = false

  node.linked = linked

  if (actualStart !== null || node.isManual) {
    const start =
      actualStart ??
      ownStart ??
      (ownEnd !== null ? spanTo(node, ownEnd).start : linked ? earliest : null)

    if (start === null || start === -Infinity) {
      return
    }

    const actualEnd = parseEndDate(task.actualEnd)
    const span = spanFrom(node, start)
    const plannedEnd =
      node.isManual && task.duration == null && ownEnd !== null
        ? ownEnd
        : span.segments
          ? span.end
          : calendar.add(start, node.duration)
    const end = Math.max(start, actualEnd ?? plannedEnd)

    // Somebody decided about these dates, so they may be outside of working hours.
    assign(node, { ...span, start, end: node.isMilestone ? start : end })
  } else {
    const isFixed =
      FIXED_CONSTRAINTS.includes(task.constraint?.type ?? '') && getConstraintDate(task) !== null
    let start = earliest

    if (!linked && !isFixed) {
      // The own start of a task that is planned late is just where it was placed the last time.
      const own =
        task.constraint?.type === 'alap' && !project.backward && project.first !== null
          ? project.first
          : (ownStart ?? (ownEnd !== null ? spanTo(node, ownEnd).start : null))

      isDelayed = own !== null && own >= start && !!task.levelingDelay

      const anchor = project.backward ? project.end : project.start

      // A task without any dates is not planned yet, also in a project that has a start.
      if (own === null && start === -Infinity && (anchor === null || task.duration == null)) {
        return
      }

      start = Math.max(
        start,
        own ?? (project.backward && anchor !== null ? spanTo(node, anchor).start : -Infinity),
      )
    } else if (node.isIncomplete && !isFixed && ownStart !== null) {
      start = Math.max(start, ownStart)
    }

    if (project.start !== null && !project.backward) {
      start = Math.max(start, project.start)
    }

    start = applyConstraint(node, start)

    if (!Number.isFinite(start)) {
      return
    }

    assign(node, spanFrom(node, start))
  }

  const early =
    isDelayed && !place
      ? spanFrom(node, calendar.subtract(node.start, task.levelingDelay! * HOUR))
      : node

  node.earlyStart = early.start
  node.earlyEnd = early.end

  if (isPinned(node)) {
    return
  }

  if (place) {
    assign(
      node,
      spanFrom(
        node,
        place(task, node.start, { getSpan: (start) => spanFrom(node, start), calendar }),
      ),
    )
  } else if (task.levelingDelay && !isDelayed) {
    assign(node, spanFrom(node, calendar.add(node.start, task.levelingDelay * HOUR)))
  }
}

/** Dates and values of a summary task from its children. */
function rollUp(node: Node) {
  const children = node.children.filter((child) => child.scheduled && !child.isInactive)
  let work = 0
  let done = 0
  let start = Infinity
  let end = -Infinity

  children.forEach((child) => {
    start = Math.min(start, child.start)
    end = Math.max(end, child.end)
    work += child.duration
    done += child.duration * child.progress
  })

  if (children.length > 0) {
    node.progress =
      work > 0
        ? done / work
        : children.reduce((sum, child) => sum + child.progress, 0) / children.length
  }

  if (node.isManual && node.ownStart !== null) {
    node.start = node.ownStart
    node.end = Math.max(
      node.ownStart,
      node.ownEnd ?? node.calendar.add(node.ownStart, node.duration),
    )
    node.scheduled = true
  } else if (children.length > 0) {
    node.start = start
    node.end = end
    node.scheduled = true
  } else {
    node.scheduled = false
    return
  }

  node.duration = Math.max(0, node.calendar.between(node.start, node.end))
}

/** Latest end the successors allow, by the given dates of the successors. */
function getLatestEnd(
  node: Node,
  getStart: (node: Node) => number,
  getEnd: (node: Node) => number,
): number {
  let result = Infinity

  node.outgoing.forEach((link) => {
    const { to, type, active } = link

    if (!active || !to.scheduled) {
      return
    }

    const time = subtractLag(type === 'FS' || type === 'SS' ? getStart(to) : getEnd(to), link)

    if (type === 'FS' || type === 'FF') {
      result = Math.min(result, time)
    } else if (!node.isSummary) {
      // The start of a summary task depends on one of its children only.
      result = Math.min(result, spanFrom(node, time).end)
    }
  })

  return result
}

/** Moves tasks that are planned as late as possible, and those of backward scheduled projects. */
function placeLate(ordered: Node[], order: number[]) {
  const isLate = (node: Node) =>
    !node.isSummary &&
    node.scheduled &&
    !isPinned(node) &&
    (node.task.constraint?.type === 'alap' || node.project.backward)

  if (!ordered.some(isLate)) {
    return
  }

  const count = ordered.length
  const getStart = (node: Node) => node.start
  const getEnd = (node: Node) => node.end

  for (let position = order.length - 1; position >= 0; position -= 1) {
    const vertex = order[position]
    const node = ordered[vertex % count]
    const inherited = node.parent?.upper ?? Infinity

    if (vertex >= count) {
      const { constraint } = node.task
      const limit =
        constraint?.type === 'fnlt' ? (getConstraintDate(node.task) ?? Infinity) : Infinity

      node.upper = Math.min(inherited, limit, getLatestEnd(node, getStart, getEnd))
      continue
    }

    if (node.isSummary) {
      // Its predecessors look at the dates of the children that were just moved.
      rollUp(node)
      continue
    }

    if (!isLate(node)) {
      continue
    }

    const { project, earlyStart, earlyEnd } = node
    let latest = Math.min(inherited, getLatestEnd(node, getStart, getEnd))

    if (project.backward) {
      latest = Math.min(
        latest === Infinity ? (project.end ?? earlyEnd) : latest,
        project.end ?? Infinity,
      )
    } else if (latest === Infinity) {
      latest = project.finish
    }

    const start = applyConstraint(node, spanTo(node, latest).start)

    assign(node, spanFrom(node, project.backward ? start : Math.max(start, earlyStart)))
  }

  order.forEach((vertex) => {
    const node = ordered[vertex % count]

    if (vertex >= count) {
      rollUp(node)
    } else if (isLate(node) && node.project.backward && node.task.constraint?.type === 'asap') {
      const { start, linked } = getEarliestStart(node)
      const earliest = linked ? start : (node.project.start ?? node.ownStart ?? node.start)

      assign(
        node,
        spanFrom(node, Math.min(node.start, Math.max(earliest, node.project.start ?? -Infinity))),
      )
    }
  })
}

/** Latest dates and slack, from the end of the project backwards. */
function calculateSlack(ordered: Node[], order: number[]) {
  const count = ordered.length

  for (let position = order.length - 1; position >= 0; position -= 1) {
    const vertex = order[position]
    const node = ordered[vertex % count]

    if (node.isSummary && vertex < count) {
      const children = node.children.filter((child) => child.scheduled && !child.isInactive)

      node.lateStart = children.reduce((min, child) => Math.min(min, child.lateStart), Infinity)
      node.lateEnd = children.reduce((max, child) => Math.max(max, child.lateEnd), -Infinity)

      if (children.length === 0) {
        node.lateStart = node.start
        node.lateEnd = node.end
      }

      node.earlyStart = node.start
      node.earlyEnd = node.end
      node.totalSlack = children.reduce((min, child) => Math.min(min, child.totalSlack), Infinity)
      node.freeSlack = children.reduce((min, child) => Math.min(min, child.freeSlack), Infinity)

      if (children.length === 0) {
        node.totalSlack = 0
        node.freeSlack = 0
      }

      continue
    }

    const { task, calendar, parent, project } = node
    const deadline = parseEndDate(task.deadline) ?? Infinity
    let latest = Math.min(
      parent?.lateUpper ?? Infinity,
      deadline,
      getLatestEnd(
        node,
        (item) => item.lateStart,
        (item) => item.lateEnd,
      ),
    )
    const free = Math.min(
      parent?.freeUpper ?? Infinity,
      getLatestEnd(
        node,
        (item) => item.start,
        (item) => item.end,
      ),
    )

    if (vertex >= count) {
      node.lateUpper = latest
      node.freeUpper = free
      continue
    }

    if (!node.scheduled) {
      continue
    }

    latest = Math.min(
      latest,
      project.finish,
      project.backward ? (project.end ?? Infinity) : Infinity,
    )

    const date = getConstraintDate(task)

    if (date !== null) {
      const { type } = task.constraint!

      if (type === 'mso' || type === 'mfo') {
        latest = Math.min(latest, node.end)
      } else if (type === 'fnlt') {
        latest = Math.min(latest, date)
      } else if (type === 'snlt') {
        latest = Math.min(latest, spanFrom(node, date).end)
      }
    }

    // The end is as late as its working hours allow, not just as the night after them.
    node.lateEnd = node.isMilestone ? latest : calendar.previous(latest)
    node.lateStart = spanTo(node, node.lateEnd).start
    node.totalSlack = calendar.between(node.end, latest)
    node.freeSlack =
      free === Infinity
        ? Math.max(0, node.totalSlack)
        : Math.max(0, calendar.between(node.end, free))
  }
}

/**
 * Slack of projects that are planned from their end. Tasks are at their latest dates already, so
 * slack is the time they could start earlier without moving the start of the project.
 */
function calculateBackwardSlack(ordered: Node[], order: number[]) {
  const starts = new Map<ProjectState, number>()

  ordered.forEach(({ project, scheduled, isInactive, start }) => {
    if (project.backward && scheduled && !isInactive) {
      starts.set(project, Math.min(starts.get(project) ?? Infinity, start))
    }
  })

  if (starts.size === 0) {
    return
  }

  order.forEach((vertex) => {
    const node = ordered[vertex % ordered.length]
    const first = starts.get(node.project)

    if (first === undefined || (!node.scheduled && !node.isSummary)) {
      return
    }

    if (vertex >= ordered.length) {
      const children = node.children.filter((child) => child.scheduled && !child.isInactive)

      node.earlyStart = children.reduce((min, child) => Math.min(min, child.earlyStart), node.start)
      node.earlyEnd = children.reduce((max, child) => Math.max(max, child.earlyEnd), -Infinity)
      node.totalSlack = children.reduce((min, child) => Math.min(min, child.totalSlack), Infinity)
      node.lateStart = node.start
      node.lateEnd = node.end
      return
    }

    let earliest = Math.max(first, node.parent?.lower ?? -Infinity)

    node.incoming.forEach((link) => {
      const { from, type, active } = link

      if (active && from.scheduled) {
        const time = addLag(type === 'FS' || type === 'FF' ? from.earlyEnd : from.earlyStart, link)

        earliest = Math.max(
          earliest,
          type === 'FS' || type === 'SS' || node.isSummary ? time : spanTo(node, time).start,
        )
      }
    })

    if (node.isSummary) {
      node.lower = earliest
      return
    }

    const early = spanFrom(node, Math.min(node.start, applyConstraint(node, earliest)))

    node.earlyStart = early.start
    node.earlyEnd = early.end
    node.lateStart = node.start
    node.lateEnd = node.end
    node.totalSlack = isPinned(node) ? 0 : node.calendar.between(early.start, node.start)
  })
}

function calculateCosts(
  node: Node,
  assignments: readonly GanttAssignment[],
  resources: ReadonlyMap<string, { type?: string; rate?: number; costPerUse?: number }>,
) {
  const { task } = node

  if (node.isInactive) {
    return
  }

  let cost = task.fixedCost ?? 0
  let effort = 0
  const getType = (assignment: GanttAssignment) =>
    resources.get(assignment.resourceId)?.type ?? 'work'
  const units = assignments.reduce(
    (sum, assignment) =>
      sum +
      (resources.has(assignment.resourceId) && getType(assignment) === 'work'
        ? (assignment.units ?? 100)
        : 0),
    0,
  )
  const total = task.effort != null && !node.isSummary ? task.effort * HOUR : null

  assignments.forEach((assignment) => {
    const resource = resources.get(assignment.resourceId)

    if (!resource) {
      return
    }

    cost += resource.costPerUse ?? 0

    if (getType(assignment) === 'cost') {
      cost += assignment.cost ?? 0
    } else if (getType(assignment) === 'material') {
      cost += (assignment.quantity ?? 1) * (resource.rate ?? 0)
    } else if (!node.isSummary) {
      const occurrences = node.task.recurrence ? (node.segments?.length ?? 1) : 1
      const share = (assignment.units ?? 100) / 100
      const work =
        total !== null && units > 0
          ? (total * share * 100) / units
          : node.duration * occurrences * share

      effort += work
      cost += (work / HOUR) * (resource.rate ?? 0)
    }
  })

  effort = units === 0 && total !== null ? total : effort

  let actualCost = (cost * node.progress) / 100

  node.children.forEach((child) => {
    effort += child.effort
    cost += child.cost
    actualCost += child.actualCost
  })
  node.effort = effort
  node.cost = cost
  node.actualCost = task.actualCost ?? actualCost
}

function findConflicts(ordered: Node[], links: Link[], conflicts: GanttConflict[]) {
  links.forEach((link) => {
    const { from, to, type, active, dependency } = link

    if (!active || !from.scheduled || !to.scheduled || to.progress >= 100) {
      return
    }

    const required = addLag(type === 'FS' || type === 'FF' ? from.end : from.start, link)
    const actual = type === 'FS' || type === 'SS' ? to.start : to.end

    if (to.calendar.between(actual, required) > TOLERANCE) {
      conflicts.push({
        id: `dependency:${dependency.id}`,
        type: 'dependency',
        taskId: to.task.id,
        dependencyId: dependency.id,
        date: required,
      })
    }
  })

  ordered.forEach((node) => {
    const { task, project, start, end, calendar } = node

    if (!node.scheduled || node.isInactive || (node.progress >= 100 && !task.actualEnd)) {
      return
    }

    const add = (type: GanttConflict['type'], date: number) =>
      conflicts.push({ id: `${type}:${task.id}`, type, taskId: task.id, date })
    const deadline = parseEndDate(task.deadline)
    const constraint = getConstraintDate(task)

    if (deadline !== null && calendar.between(deadline, end) > TOLERANCE) {
      add('deadline', deadline)
    }

    if (constraint !== null) {
      const { type } = task.constraint!
      const actual = isFinishConstraint(type) ? end : start
      const difference = calendar.between(constraint, actual)
      const isMissed =
        (type === 'snet' || type === 'fnet'
          ? -difference
          : type === 'snlt' || type === 'fnlt'
            ? difference
            : Math.abs(difference)) > TOLERANCE

      if (isMissed) {
        add('constraint', constraint)
      }
    }

    if (node.isSummary) {
      return
    }

    if (project.start !== null && calendar.between(start, project.start) > TOLERANCE) {
      add('project-start', project.start)
    }

    if (project.end !== null && calendar.between(project.end, end) > TOLERANCE) {
      add('project-end', project.end)
    }
  })
}

function isSameSpan(a: GanttScheduledTask['segments'], b: GanttScheduledTask['segments']) {
  return (
    a === b ||
    (!!a &&
      !!b &&
      a.length === b.length &&
      a.every(({ start, end }, index) => start === b[index].start && end === b[index].end))
  )
}

/** Calculates all dates, slack, costs and conflicts of a plan. Does not change its input. */
export function calculateSchedule(
  data: GanttDataset<any>,
  options: GanttScheduleOptions = {},
): GanttSchedule {
  const tree = options.tree ?? buildTree(data.tasks)
  const registry = options.registry ?? new CalendarRegistry(data.calendars)
  const conflicts: GanttConflict[] = []
  const { nodes, assignments, resources } = createNodes(data, tree, registry, options)
  const ordered = [...nodes.values()]
  const links = createLinks(data, nodes, conflicts)
  const order = sortNodes(ordered, conflicts, options.compare)
  const count = ordered.length

  ordered.forEach(({ project, task, isSummary, isInactive, incoming, ownStart }) => {
    const isStarting =
      !isSummary && !isInactive && task.constraint?.type !== 'alap' && incoming.length === 0

    if (isStarting && ownStart !== null) {
      project.first = Math.min(project.first ?? Infinity, ownStart)
    }
  })

  order.forEach((vertex) => {
    const node = ordered[vertex % count]

    if (vertex >= count) {
      rollUp(node)
    } else if (node.isSummary) {
      const { start, linked } = getEarliestStart(node)
      const constraint = node.task.constraint?.type === 'snet' ? getConstraintDate(node.task) : null

      node.linked = linked
      node.lower = Math.max(start, constraint ?? -Infinity)
    } else {
      placeEarly(node, options.place)
    }
  })

  const measureProjects = () =>
    ordered.forEach((node) => {
      if (node.scheduled && !node.isInactive) {
        node.project.finish = Math.max(node.project.finish, node.end)
      }
    })

  measureProjects()
  placeLate(ordered, order)
  ordered.forEach(({ project }) => {
    project.finish = -Infinity
  })
  measureProjects()
  calculateSlack(ordered, order)
  calculateBackwardSlack(ordered, order)

  // Children come after their parents, so this goes from the bottom up.
  for (let index = count - 1; index >= 0; index -= 1) {
    calculateCosts(ordered[index], assignments.get(ordered[index].task.id) ?? [], resources)
  }

  findConflicts(ordered, links, conflicts)

  const tasks = new Map<string, GanttScheduledTask>()
  let start: number | null = null
  let end: number | null = null

  ordered.forEach((node) => {
    const { task, scheduled, project, isSummary, calendar } = node
    const limit = project.criticalSlack * calendar.getUnitLength('day') + TOLERANCE
    const value = (time: number) => (scheduled && Number.isFinite(time) ? Math.round(time) : 0)
    const next: GanttScheduledTask = {
      id: task.id,
      scheduled,
      start: value(node.start),
      end: value(node.end),
      duration: scheduled || !isSummary ? Math.round(node.duration) : 0,
      isSummary: isSummary || node.isUnloaded,
      isMilestone: node.isMilestone && !node.isUnloaded,
      isManual: node.isManual,
      isInactive: node.isInactive,
      segments: node.segments,
      isRecurring: !!task.recurrence && !isSummary,
      progress: Math.round(node.progress * 100) / 100,
      earlyStart: value(node.earlyStart),
      earlyEnd: value(node.earlyEnd),
      lateStart: value(node.lateStart),
      lateEnd: value(node.lateEnd),
      totalSlack: value(node.totalSlack),
      freeSlack: value(node.freeSlack),
      critical: scheduled && !node.isInactive && node.progress < 100 && node.totalSlack <= limit,
      deadline: parseEndDate(task.deadline),
      effort: Math.round(node.effort),
      cost: node.cost,
      actualCost: node.actualCost,
      projectId: project.id,
    }
    const previous = options.previous?.tasks.get(task.id)
    const isUnchanged =
      previous &&
      (Object.keys(next) as (keyof GanttScheduledTask)[]).every((key) =>
        key === 'segments'
          ? isSameSpan(previous.segments, next.segments)
          : previous[key] === next[key],
      )

    tasks.set(task.id, isUnchanged ? previous : next)

    if (scheduled && !node.isInactive) {
      start = Math.min(start ?? Infinity, next.start)
      end = Math.max(end ?? -Infinity, next.end)
    }
  })

  const criticalDependencies = new Set<string>()

  links.forEach((link) => {
    const { from, to, type, active, dependency } = link

    if (
      active &&
      tasks.get(from.task.id)!.critical &&
      tasks.get(to.task.id)!.critical &&
      Math.abs(
        to.calendar.between(
          addLag(type === 'FS' || type === 'FF' ? from.end : from.start, link),
          type === 'FS' || type === 'SS' ? to.start : to.end,
        ),
      ) <= TOLERANCE
    ) {
      criticalDependencies.add(dependency.id)
    }
  })

  return { tasks, conflicts, criticalDependencies, start, end }
}

/** Whether a dependency would make a task wait for itself, directly or through summary tasks. */
export function createsCycle(
  data: Pick<GanttDataset, 'dependencies'>,
  tree: GanttTree,
  from: string,
  to: string,
  ignoredId?: string,
): boolean {
  const outgoing = groupBy(
    data.dependencies.filter((item) => !item.inactive && item.id !== ignoredId),
    (item) => item.from,
  )
  const seenStarts = new Set<string>()
  const seenEnds = new Set<string>()
  const stack: { id: string; atEnd: boolean }[] = [{ id: to, atEnd: false }]

  while (stack.length > 0) {
    const { id, atEnd } = stack.pop()!
    const seen = atEnd ? seenEnds : seenStarts
    const children = tree.children.get(id)

    if (seen.has(id)) {
      continue
    }

    seen.add(id)

    if (children && !atEnd) {
      children.forEach((child) => stack.push({ id: child.id, atEnd: false }))
      stack.push({ id, atEnd: true })
      continue
    }

    if (id === from) {
      return true
    }

    outgoing.get(id)?.forEach((item) => stack.push({ id: item.to, atEnd: false }))

    const parentId = tree.parents.get(id)

    if (parentId) {
      stack.push({ id: parentId, atEnd: true })
    }
  }

  return false
}
