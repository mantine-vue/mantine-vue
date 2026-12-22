import type {
  KanbanCard,
  KanbanPermissionAction,
  KanbanPermissionCheck,
  KanbanPermissionContext,
  KanbanPermissions,
} from '../types'

/** Fields with an action of their own. Every other field needs `card:update`. */
const FIELD_ACTIONS: Record<string, KanbanPermissionAction> = {
  assigneeIds: 'card:assign',
  comments: 'card:comment',
  attachments: 'card:attach',
  votes: 'card:vote',
  columnId: 'card:move',
  swimlaneId: 'card:move',
}

export const getFieldAction = (field: string): KanbanPermissionAction =>
  FIELD_ACTIONS[field] ?? 'card:update'

/** Names of the fields that changes touch, with the keys of `data` as `data.key`. */
export const getChangedFields = (changes: Partial<KanbanCard<any>>): string[] =>
  Object.keys(changes).flatMap((key) =>
    key === 'data' && changes.data
      ? Object.keys(changes.data).map((name) => `data.${name}`)
      : [key],
  )

/** Turns the `permissions` option into a function. Without permissions everything is allowed. */
export function resolvePermissions<TData>(
  permissions: KanbanPermissions<TData> | undefined,
): KanbanPermissionCheck<TData> {
  if (!permissions) {
    return () => true
  }

  if (typeof permissions === 'function') {
    return permissions
  }

  return (action, context) => {
    const permission = permissions[action]

    return typeof permission === 'function' ? permission(context) : (permission ?? true)
  }
}

export type KanbanRoleGrants<TData = any> = Record<
  string,
  | '*'
  | (
      | KanbanPermissionAction
      | {
          action: KanbanPermissionAction | KanbanPermissionAction[]

          /** Narrows the grant, for example to cards assigned to the user. */
          when: (context: KanbanPermissionContext<TData>) => boolean
        }
    )[]
>

/**
 * Role-based access control. A user may do what any of their roles grants, and nothing else.
 *
 * These checks shape the interface. The backend has to enforce them again.
 */
export function createRolePermissions<TData = any>(
  grants: KanbanRoleGrants<TData>,
): KanbanPermissionCheck<TData> {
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
