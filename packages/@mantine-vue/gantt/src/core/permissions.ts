import type {
  GanttOperation,
  GanttPermissionAction,
  GanttPermissionContext,
  GanttPermissions,
  GanttTask,
} from '../types'

/** Fields that decide about dates. */
const SCHEDULE_FIELDS = new Set<string>([
  'start',
  'end',
  'duration',
  'durationUnit',
  'scheduling',
  'constraint',
  'calendarId',
  'ignoreResourceCalendars',
  'segments',
  'recurrence',
  'levelingDelay',
  'effort',
  'effortMode',
  'actualStart',
  'actualEnd',
  'inactive',
] satisfies (keyof GanttTask)[])

export interface GanttRequiredPermission {
  action: GanttPermissionAction

  /** Tasks the action applies to. */
  taskIds: string[]
}

/** What somebody has to be allowed to do for an operation. */
export function getRequiredPermissions(
  operation: GanttOperation<any>,
  getDependency?: (id: string) => { to: string } | undefined,
): GanttRequiredPermission[] {
  switch (operation.type) {
    case 'task:create':
      return [
        {
          action: 'task:create',
          taskIds: operation.position.parentId ? [operation.position.parentId] : [],
        },
      ]
    case 'task:update':
      return operation.updates.flatMap(({ id, changes }) => {
        const fields = Object.keys(changes)
        const scheduling = fields.filter((field) => SCHEDULE_FIELDS.has(field))

        return [
          ...(scheduling.length > 0 ? [{ action: 'task:schedule' as const, taskIds: [id] }] : []),
          ...(scheduling.length < fields.length
            ? [{ action: 'task:update' as const, taskIds: [id] }]
            : []),
        ]
      })
    case 'task:move':
    case 'task:delete':
      return [{ action: operation.type, taskIds: operation.ids }]
    case 'task:split':
    case 'task:join':
      return [{ action: 'task:schedule', taskIds: [operation.id] }]
    case 'task:merge':
      return [
        { action: 'task:schedule', taskIds: operation.ids },
        { action: 'task:delete', taskIds: operation.ids },
      ]
    case 'dependency:create':
      return [{ action: 'dependency:edit', taskIds: operation.dependencies.map(({ to }) => to) }]
    case 'dependency:update':
      return [
        {
          action: 'dependency:edit',
          taskIds: operation.updates.flatMap(({ id }) => getDependency?.(id)?.to ?? []),
        },
      ]
    case 'dependency:delete':
      return [
        {
          action: 'dependency:edit',
          taskIds: operation.ids.flatMap((id) => getDependency?.(id)?.to ?? []),
        },
      ]
    case 'assignment:set':
      return [{ action: 'assignment:edit', taskIds: [operation.taskId] }]
    case 'resource:create':
    case 'resource:update':
    case 'resource:delete':
      return [{ action: 'resource:edit', taskIds: [] }]
    case 'calendar:save':
    case 'calendar:delete':
      return [{ action: 'calendar:edit', taskIds: [] }]
    case 'project:save':
    case 'project:delete':
      return [{ action: 'project:edit', taskIds: [] }]
    case 'baseline:create':
    case 'baseline:delete':
      return [{ action: 'baseline:edit', taskIds: [] }]
    case 'schedule:level':
      return [{ action: 'task:schedule', taskIds: Object.keys(operation.delays) }]
    case 'data:replace':
      return [{ action: 'import', taskIds: [] }]
    case 'batch':
      return operation.operations.flatMap((item) => getRequiredPermissions(item, getDependency))
  }
}

export function resolvePermission<TData>(
  permissions: GanttPermissions<TData> | undefined,
  action: GanttPermissionAction,
  context: GanttPermissionContext<TData>,
): boolean {
  return typeof permissions === 'function'
    ? permissions(action, context)
    : (permissions?.[action] ?? true)
}

export type GanttRoleGrants<TData = any> = Record<
  string,
  | '*'
  | (
      | GanttPermissionAction
      | {
          action: GanttPermissionAction | GanttPermissionAction[]

          /** Narrows the grant, for example to tasks of a department. */
          when: (context: GanttPermissionContext<TData>) => boolean
        }
    )[]
>

/**
 * Role-based access control. A user may do what any of their roles grants, and nothing else.
 *
 * These checks shape the interface. The backend has to enforce them again.
 */
export function createGanttRolePermissions<TData = any>(
  grants: GanttRoleGrants<TData>,
): (action: GanttPermissionAction, context: GanttPermissionContext<TData>) => boolean {
  return (action, context) =>
    (context.user?.roles ?? []).some((role) => {
      const granted = Object.hasOwn(grants, role) ? grants[role] : []

      return (
        granted === '*' ||
        granted.some((grant) =>
          typeof grant === 'string'
            ? grant === action
            : (Array.isArray(grant.action)
                ? grant.action.includes(action)
                : grant.action === action) && grant.when(context),
        )
      )
    })
}
