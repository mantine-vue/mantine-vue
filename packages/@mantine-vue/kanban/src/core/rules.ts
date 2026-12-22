import type {
  KanbanBoardData,
  KanbanCard,
  KanbanColumn,
  KanbanLimit,
  KanbanOperation,
  KanbanPermissionAction,
  KanbanPermissionCheck,
  KanbanRejection,
  KanbanRule,
  KanbanTransition,
  KanbanUser,
} from '../types'
import { measureCards } from './aggregate'
import { getColumnKeyMap, hasChanges, mergeEntity, type KanbanReduction } from './operations'
import { getChangedFields, getFieldAction } from './permissions'
import { getFieldValue, isEmptyValue, toArray } from './utils'

export interface KanbanRuleOptions<TData> {
  board: KanbanBoardData<TData>
  user: KanbanUser | null
  readOnly: boolean
  can: KanbanPermissionCheck<TData>
  rules: readonly KanbanRule<TData>[]
  transitions: readonly KanbanTransition<TData>[] | undefined

  /** Lane of a card, by which limits with the scope `cell` count. */
  getLaneKey: (card: KanbanCard<TData>) => string | null

  /** Cards of a column, or of a group of them, that only the backend knows. */
  getUnloadedCount?: (columnId: string) => number

  /** Result of the operation, computed only when a check needs it. */
  reduce: () => KanbanReduction<TData>
}

const matches = (columns: string | string[], id: string | undefined) =>
  toArray(columns).some((column) => column === '*' || column === id)

/** Whether a card may move between two columns, regardless of who moves it where within them. */
function checkTransition<TData>(
  card: KanbanCard<TData>,
  from: KanbanColumn | undefined,
  to: KanbanColumn,
  transitions: readonly KanbanTransition<TData>[] | undefined,
  user: KanbanUser | null,
): KanbanRejection | null {
  if (from?.allowDrag === false) {
    return { code: 'drag-disabled' }
  }

  if (to.allowDrop === false) {
    return { code: 'drop-disabled' }
  }

  if (from?.allowedTransitions && !from.allowedTransitions.includes(to.id)) {
    return { code: 'transition-not-allowed' }
  }

  if (!transitions) {
    return null
  }

  const candidates = transitions.filter(
    (transition) => matches(transition.from, from?.id) && matches(transition.to, to.id),
  )

  let rejection: KanbanRejection = { code: 'transition-not-allowed' }

  // Several transitions may connect the same columns, for example one per role. One has to pass.
  for (const { roles, requiredFields, guard, message } of candidates) {
    const missing = requiredFields?.filter((field) => isEmptyValue(getFieldValue(card, field)))

    if (roles && !roles.some((role) => user?.roles?.includes(role))) {
      rejection = { code: 'permission-denied', message }
    } else if (missing?.length) {
      rejection = { code: 'required-fields', fields: missing, message }
    } else {
      const result = guard?.({ card, from: from ?? null, to, user }) ?? true

      if (result === true) {
        return null
      }

      rejection = {
        code: 'transition-not-allowed',
        message: typeof result === 'string' ? result : message,
      }
    }
  }

  return rejection
}

/** Finds a card that would, directly or through others, wait for itself. */
function hasDependencyCycle<TData>(
  cards: readonly KanbanCard<TData>[],
  id: string,
  dependencies: KanbanCard<TData>['dependencies'],
): boolean {
  const byId = new Map(cards.map((card) => [card.id, card]))
  const visited = new Set<string>()
  const queue = (dependencies ?? [])
    .filter(({ type }) => type === 'blocked-by')
    .map(({ cardId }) => cardId)

  while (queue.length > 0) {
    const current = queue.pop()!

    if (current === id) {
      return true
    }

    if (!visited.has(current)) {
      visited.add(current)
      byId.get(current)?.dependencies?.forEach(({ cardId, type }) => {
        if (type === 'blocked-by') {
          queue.push(cardId)
        }
      })
    }
  }

  return false
}

/** Rejects changes that push a strict limit further out of bounds. */
function checkLimits<TData>(options: KanbanRuleOptions<TData>): KanbanRejection | null {
  const { board, getLaneKey, getUnloadedCount, reduce } = options
  const strictColumns = board.columns.filter(({ limit }) => limit?.mode === 'strict')
  const strictLanes = board.swimlanes.filter(({ limit }) => limit?.mode === 'strict')

  if (strictColumns.length === 0 && strictLanes.length === 0) {
    return null
  }

  const next = reduce().board

  const collect = (cards: readonly KanbanCard<TData>[]) => {
    const columnsByKey = getColumnKeyMap(board.columns)
    const groups = new Map<string, KanbanCard<TData>[]>()
    const push = (key: string, card: KanbanCard<TData>) => {
      const group = groups.get(key)

      if (group) {
        group.push(card)
      } else {
        groups.set(key, [card])
      }
    }

    cards.forEach((card) => {
      const columnId = columnsByKey.get(card.columnId)?.id ?? card.columnId

      push(JSON.stringify(['cell', columnId, getLaneKey(card)]), card)

      let column = columnsByKey.get(columnId)
      const visited = new Set<string>()

      while (column && !visited.has(column.id)) {
        visited.add(column.id)
        push(JSON.stringify(['column', column.id]), card)
        column = column.parentId ? columnsByKey.get(column.parentId) : undefined
      }

      push(JSON.stringify(['lane', card.swimlaneId ?? null]), card)
    })

    return groups
  }

  const before = collect(board.cards)
  const after = collect(next.cards)

  const check = (limit: KanbanLimit, key: string, unloaded = 0): KanbanRejection | null => {
    const previous = measureCards(limit, before.get(key) ?? []) + unloaded
    const current = measureCards(limit, after.get(key) ?? []) + unloaded

    if (limit.max !== undefined && current > limit.max && current > previous) {
      return { code: 'max-limit' }
    }

    return limit.min !== undefined && current < limit.min && current < previous
      ? { code: 'min-limit' }
      : null
  }

  for (const { id, limit } of strictColumns) {
    const keys =
      limit!.scope === 'cell'
        ? [...new Set([...before.keys(), ...after.keys()])].filter((key) =>
            key.startsWith(JSON.stringify(['cell', id]).slice(0, -1) + ','),
          )
        : [JSON.stringify(['column', id])]

    // It is unknown in which swimlane they are, and what a custom measure makes of them.
    const unloaded = limit!.scope === 'cell' || limit!.measure ? 0 : (getUnloadedCount?.(id) ?? 0)

    for (const key of keys) {
      const rejection = check(limit!, key, unloaded)

      if (rejection) {
        return rejection
      }
    }
  }

  for (const { id, limit } of strictLanes) {
    const rejection = check(limit!, JSON.stringify(['lane', id]))

    if (rejection) {
      return rejection
    }
  }

  return null
}

function checkBuiltIn<TData>(
  operation: KanbanOperation<TData>,
  options: KanbanRuleOptions<TData>,
): KanbanRejection | null {
  const { board, user, can, transitions } = options
  const columnsByKey = getColumnKeyMap(board.columns)
  const denied: KanbanRejection = { code: 'permission-denied' }
  const missing: KanbanRejection = { code: 'not-found' }
  const invalid: KanbanRejection = { code: 'invalid' }

  const findCards = (ids: readonly string[]) => {
    const wanted = new Set(ids)

    return board.cards.filter((card) => wanted.has(card.id))
  }

  const getSwimlane = (id: string | null | undefined) =>
    board.swimlanes.find((swimlane) => swimlane.id === id)

  const checkEntity = (
    kind: 'column' | 'swimlane',
    action: 'create' | 'update' | 'move' | 'delete',
    entity: { id: string; locked?: boolean } | undefined,
    changesOnlyLock = false,
  ): KanbanRejection | null => {
    if (!entity) {
      return missing
    }

    if (!can(`${kind}:${action}` as KanbanPermissionAction, { user, [kind]: entity })) {
      return denied
    }

    return action !== 'create' && entity.locked && !changesOnlyLock ? { code: 'locked' } : null
  }

  const onlyLock = (changes: object) => Object.keys(changes).every((key) => key === 'locked')

  switch (operation.type) {
    case 'card:add': {
      const column = columnsByKey.get(operation.to.columnId)

      if (!column) {
        return missing
      }

      if (column.allowAdd === false) {
        return { code: 'drop-disabled' }
      }

      const ids = new Set(operation.cards.map(({ id }) => id))

      if (
        !ids.size ||
        ids.has('') ||
        ids.size !== operation.cards.length ||
        board.cards.some(({ id }) => ids.has(id)) ||
        operation.cards.some((card) => columnsByKey.get(card.columnId) !== column)
      ) {
        return invalid
      }

      const swimlane = getSwimlane(operation.to.swimlaneId ?? operation.cards[0]?.swimlaneId)

      return operation.cards.every((card) => can('card:create', { user, card, column, swimlane }))
        ? null
        : denied
    }

    case 'card:update': {
      const cards = findCards(operation.updates.map(({ id }) => id))
      const updates = new Map(operation.updates.map(({ id, changes }) => [id, changes]))

      if (cards.length === 0) {
        return missing
      }

      for (const card of cards) {
        const changes = updates.get(card.id)!
        const column = columnsByKey.get(card.columnId)
        const swimlane = getSwimlane(card.swimlaneId)

        if (card.locked && !onlyLock(changes)) {
          return { code: 'locked' }
        }

        const target = changes.columnId === undefined ? column : columnsByKey.get(changes.columnId)
        const targetLane =
          changes.swimlaneId === undefined ? swimlane : getSwimlane(changes.swimlaneId)
        const allowed = getChangedFields(changes)
          .filter((field) => field !== 'id')
          .every((field) => {
            const action = getFieldAction(field)
            return action === 'card:move'
              ? can(action, { user, card, column: target, swimlane: targetLane, field })
              : can(action, { user, card, column, swimlane, field })
          })

        if (!allowed) {
          return denied
        }

        if (changes.title !== undefined && isEmptyValue(changes.title)) {
          return { code: 'required-fields', fields: ['title'] }
        }

        if (
          changes.dependencies &&
          hasDependencyCycle(options.reduce().board.cards, card.id, changes.dependencies)
        ) {
          return { code: 'dependency-cycle' }
        }

        if (changes.columnId !== undefined && !target) {
          return missing
        }

        if (
          changes.swimlaneId !== undefined &&
          changes.swimlaneId !== card.swimlaneId &&
          targetLane?.allowDrop === false
        ) {
          return { code: 'drop-disabled' }
        }

        if (target && target.id !== column?.id) {
          // Fields changed together with the column count as filled in.
          const rejection = checkTransition(
            mergeEntity(card, { ...changes, columnId: card.columnId }),
            column,
            target,
            transitions,
            user,
          )

          if (rejection) {
            return rejection
          }
        }
      }

      return null
    }

    case 'card:move': {
      const cards = findCards(operation.cardIds)
      const to = columnsByKey.get(operation.to.columnId)

      if (new Set(operation.cardIds).size !== operation.cardIds.length) {
        return invalid
      }

      if (cards.length === 0 || !to) {
        return missing
      }

      for (const card of cards) {
        const from = columnsByKey.get(card.columnId)
        const laneId = operation.to.swimlaneId
        const swimlane = getSwimlane(laneId === undefined ? card.swimlaneId : laneId)

        if (card.locked) {
          return { code: 'locked' }
        }

        if (!can('card:move', { user, card, column: to, swimlane })) {
          return denied
        }

        if (swimlane?.allowDrop === false && swimlane.id !== card.swimlaneId) {
          return { code: 'drop-disabled' }
        }

        const rejection =
          from?.id === to.id
            ? null
            : checkTransition(
                mergeEntity(card, operation.changes?.[card.id] ?? {}),
                from,
                to,
                transitions,
                user,
              )

        if (rejection) {
          return rejection
        }
      }

      return null
    }

    case 'card:delete': {
      const cards = findCards(operation.cardIds)

      if (cards.length === 0) {
        return missing
      }

      if (cards.some((card) => card.locked)) {
        return { code: 'locked' }
      }

      return cards.every((card) =>
        can('card:delete', {
          user,
          card,
          column: columnsByKey.get(card.columnId),
          swimlane: getSwimlane(card.swimlaneId),
        }),
      )
        ? null
        : denied
    }

    case 'column:add':
      return !operation.column.id || board.columns.some(({ id }) => id === operation.column.id)
        ? invalid
        : checkEntity('column', 'create', operation.column)
    case 'column:update':
      return checkEntity(
        'column',
        'update',
        columnsByKey.get(operation.id),
        onlyLock(operation.changes),
      )
    case 'column:move':
      return checkEntity('column', 'move', columnsByKey.get(operation.id))
    case 'column:delete':
      return checkEntity('column', 'delete', columnsByKey.get(operation.id))
    case 'swimlane:add':
      return !operation.swimlane.id || getSwimlane(operation.swimlane.id)
        ? invalid
        : checkEntity('swimlane', 'create', operation.swimlane)
    case 'swimlane:update':
      return checkEntity(
        'swimlane',
        'update',
        getSwimlane(operation.id),
        onlyLock(operation.changes),
      )
    case 'swimlane:move':
      return checkEntity('swimlane', 'move', getSwimlane(operation.id))
    case 'swimlane:delete':
      return checkEntity('swimlane', 'delete', getSwimlane(operation.id))
    case 'board:import':
      return can('board:import', { user }) ? null : denied
  }
}

/** Normalizes what checks return. `null` means that nothing objects. */
export function toRejection(
  result: boolean | string | KanbanRejection | null | undefined | void,
  code: KanbanRejection['code'],
  ruleId?: string,
): KanbanRejection | null {
  if (result === false) {
    return { code, ruleId }
  }

  if (typeof result === 'string') {
    return { code, ruleId, message: result }
  }

  return result && typeof result === 'object' ? { ruleId, ...result } : null
}

const appliesTo = (rule: KanbanRule<any>, operation: KanbanOperation<any>) =>
  !rule.on || toArray(rule.on).includes(operation.type)

const createRuleContext = <TData>(
  operation: KanbanOperation<TData>,
  options: KanbanRuleOptions<TData>,
) => {
  const columns = getColumnKeyMap(options.board.columns)

  return {
    operation,
    board: options.board,
    user: options.user,
    getCard: (id: string) => options.board.cards.find((card) => card.id === id),
    getColumn: (id: string) => columns.get(id),
  }
}

/** Runs every synchronous check. Returns the first objection. */
export function evaluateOperation<TData>(
  operation: KanbanOperation<TData>,
  options: KanbanRuleOptions<TData>,
): KanbanRejection | null {
  if (options.readOnly) {
    return { code: 'read-only' }
  }

  const rejection = checkBuiltIn(operation, options) ?? checkLimits(options)

  if (rejection) {
    return rejection
  }

  const context = createRuleContext(operation, options)

  for (const rule of options.rules) {
    if (rule.validate && appliesTo(rule, operation)) {
      const result = toRejection(rule.validate(context), 'rule', rule.id)

      if (result) {
        return result
      }
    }
  }

  return null
}

/** Adds the field changes of automations to the result of an operation. */
export function applyEffects<TData>(
  operation: KanbanOperation<TData>,
  reduction: KanbanReduction<TData>,
  options: KanbanRuleOptions<TData>,
): KanbanReduction<TData> {
  const effects = options.rules.filter((rule) => rule.effect && appliesTo(rule, operation))
  const isCardOperation =
    operation.type === 'card:add' ||
    operation.type === 'card:update' ||
    operation.type === 'card:move'

  if (effects.length === 0 || !isCardOperation) {
    return reduction
  }

  const context = createRuleContext(operation, options)
  const previous = new Map(
    options.board.cards
      .filter((card) => reduction.touched.cards.has(card.id))
      .map((card) => [card.id, card]),
  )

  return {
    ...reduction,
    board: {
      ...reduction.board,
      cards: reduction.board.cards.map((card) => {
        if (!reduction.touched.cards.has(card.id)) {
          return card
        }

        return effects.reduce((current, rule) => {
          const changes = rule.effect!({
            ...context,
            card: current,
            previous: previous.get(card.id) ?? null,
          })

          return changes && hasChanges(current, changes) ? mergeEntity(current, changes) : current
        }, card)
      }),
    },
  }
}

/** Keeps cards from being finished while something they are blocked by is unfinished. */
export function createDependencyRule<TData = any>(
  options: { message?: string; columnIds?: string[] } = {},
): KanbanRule<TData> {
  return {
    id: 'dependencies',
    on: ['card:move', 'card:update'],
    validate: ({ operation, board, getColumn }) => {
      const isDone = (columnId: string) => !!getColumn(columnId)?.done
      const isRestricted = (columnId: string) =>
        options.columnIds ? options.columnIds.includes(columnId) : isDone(columnId)

      const targets =
        operation.type === 'card:move'
          ? operation.cardIds.map((id) => [id, operation.to.columnId] as const)
          : operation.type === 'card:update'
            ? operation.updates.flatMap(({ id, changes }) =>
                changes.columnId ? [[id, changes.columnId] as const] : [],
              )
            : []

      if (!targets.some(([, columnId]) => isRestricted(columnId))) {
        return null
      }

      const cards = new Map(board.cards.map((card) => [card.id, card]))
      const moving = new Map(targets)
      const isBlocked = targets.some(
        ([id, columnId]) =>
          isRestricted(columnId) &&
          cards.get(id)?.dependencies?.some(({ cardId, type }) => {
            const blocker = cards.get(cardId)

            return (
              type === 'blocked-by' &&
              !!blocker &&
              // Finishing a card together with what blocks it is fine.
              !isDone(moving.get(cardId) ?? blocker.columnId)
            )
          }),
      )

      return isBlocked ? { code: 'blocked', message: options.message } : null
    },
  }
}

/** Requires fields to have a value before a card can enter columns. */
export function createRequiredFieldsRule<TData = any>(options: {
  columnIds: string[]
  fields: string[]
  message?: string
}): KanbanRule<TData> {
  return {
    id: `required:${options.columnIds.join(',')}`,
    on: ['card:move', 'card:update', 'card:add'],
    validate: ({ operation, getCard }) => {
      const cards =
        operation.type === 'card:add'
          ? operation.cards
          : operation.type === 'card:move'
            ? operation.cardIds.flatMap((id) => {
                const card = getCard(id)

                return card
                  ? [
                      mergeEntity(card, {
                        ...operation.changes?.[id],
                        columnId: operation.to.columnId,
                      }),
                    ]
                  : []
              })
            : operation.type === 'card:update'
              ? operation.updates.flatMap(({ id, changes }) => {
                  const card = getCard(id)

                  return card ? [mergeEntity(card, changes)] : []
                })
              : []

      const fields = options.fields.filter((field) =>
        cards.some(
          (card) =>
            options.columnIds.includes(card.columnId) && isEmptyValue(getFieldValue(card, field)),
        ),
      )

      return fields.length > 0
        ? { code: 'required-fields', fields, message: options.message }
        : null
    },
  }
}
