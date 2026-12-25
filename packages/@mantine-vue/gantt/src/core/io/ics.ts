import type { GanttDataset, GanttSchedule } from '../../types'
import { formatDate } from '../date'

const escape = (text: string) =>
  text
    .replace(/\\/g, '\\\\')
    .replace(/([;,])/g, '\\$1')
    .replace(/\r\n?|\n/g, '\\n')

/** Lines are limited to 75 bytes and continue after a line break and a space. */
function fold(line: string) {
  const encoder = new TextEncoder()
  const lines: string[] = []
  let current = ''
  let size = 0

  for (const char of line) {
    const length = encoder.encode(char).length

    if (size + length > 74) {
      lines.push(current)
      current = ' '
      size = 1
    }

    current += char
    size += length
  }

  return [...lines, current].join('\r\n')
}

/** Split and recurring tasks generate one floating-time event per segment. */
export function toIcs(data: GanttDataset<any>, schedule: GanttSchedule, name = 'Project'): string {
  const format = (time: number) => `${formatDate(time).replace(/[-:]/g, '')}00`
  const stamp = `${format(Date.now())}Z`

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Mantine Vue//Gantt//EN',
    `X-WR-CALNAME:${escape(name)}`,
    ...data.tasks.flatMap((task) => {
      const scheduled = schedule.tasks.get(task.id)

      if (!scheduled?.scheduled || scheduled.isSummary || scheduled.isInactive) {
        return []
      }

      const segments = scheduled.segments ?? [scheduled]

      return segments.flatMap(({ start, end }, index) => [
        'BEGIN:VEVENT',
        `UID:${escape(task.id)}${segments.length > 1 ? `-${index + 1}` : ''}@mantine-vue-gantt`,
        `DTSTAMP:${stamp}`,
        `DTSTART:${format(start)}`,
        ...(end > start ? [`DTEND:${format(end)}`] : []),
        `SUMMARY:${escape(task.name)}`,
        ...(task.note ? [`DESCRIPTION:${escape(task.note)}`] : []),
        'END:VEVENT',
      ])
    }),
    'END:VCALENDAR',
    '',
  ]
    .map(fold)
    .join('\r\n')
}
