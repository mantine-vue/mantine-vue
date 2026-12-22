import type { KanbanController } from '../../composables/use-kanban'
import type { KanbanCard, KanbanLocation, KanbanResult } from '../../types'
import { ROOT_LANE_ID, UNASSIGNED_LANE_ID } from '../layout'
import { createKanbanId } from '../utils'

export interface KanbanTransferOptions {
  /** Adapts a card to the board it moves to. */
  mapCard?: (card: KanbanCard<any>) => KanbanCard<any>
}

/** Cards as the receiving board would store them. */
export function prepareTransfer(
  target: KanbanController<any>,
  cards: readonly KanbanCard<any>[],
  to: KanbanLocation,
  { mapCard }: KanbanTransferOptions = {},
): { cards: KanbanCard<any>[]; to: KanbanLocation } {
  const lane = to.swimlaneId ? target.laneLayout.value.byId.get(to.swimlaneId) : undefined
  const isSwimlane = !!lane && lane.path.length === 0 && lane.id !== ROOT_LANE_ID
  const swimlaneId = isSwimlane ? (lane.id === UNASSIGNED_LANE_ID ? null : lane.id) : undefined

  return {
    to: { ...to, swimlaneId },
    cards: cards.map((source) => {
      let card: KanbanCard<any> = {
        // Swimlanes and other cards of the source are unknown to the target.
        ...source,
        swimlaneId: swimlaneId ?? null,
        parentId: null,
        dependencies: source.dependencies?.filter(({ cardId }) => target.getCard(cardId)),
      }

      card = { ...(mapCard?.(card) ?? card), columnId: to.columnId }

      lane?.path.forEach(({ groupingId, key }) => {
        const grouping = target.groupings.value.find((item) => item.id === groupingId)

        card = { ...card, ...grouping?.setKey?.(card, key) }
      })

      return target.getCard(card.id) ? { ...card, id: createKanbanId() } : card
    }),
  }
}

/**
 * Moves cards to another board.
 *
 * Both boards check, save and record their part on their own. When one of them fails, the other one
 * is restored.
 */
export async function transferCards(
  source: KanbanController<any>,
  target: KanbanController<any>,
  cardIds: readonly string[],
  to: KanbanLocation,
  options?: KanbanTransferOptions,
): Promise<KanbanResult<any>> {
  const cards = cardIds.flatMap((id) => source.getCard(id) ?? [])
  const prepared = prepareTransfer(target, cards, to, options)
  const removal = { type: 'card:delete' as const, cardIds: cards.map((card) => card.id) }
  const rejection = source.check(removal)

  if (rejection) {
    // Runs the operation only to report why it is not possible.
    return source.execute(removal)
  }

  const added = target.execute({ type: 'card:add', ...prepared })
  const newIds = prepared.cards.map((card) => card.id)

  // Interceptors may still be thinking about it, in which case the cards stay where they are.
  if (!newIds.every((id) => target.getCard(id))) {
    const result = await added

    if (!result.ok) {
      return result
    }

    const removed = await source.execute(removal)

    if (!removed.ok) {
      await target.deleteCards(result.patch?.cards.map((change) => change.id) ?? newIds)
    }

    return removed.ok ? result : removed
  }

  const [addition, deletion] = await Promise.all([added, source.execute(removal)])

  if (!addition.ok && deletion.ok) {
    const isLastStep = source.undoStack.value.at(-1)?.patches.at(-1) === deletion.patch

    // Something else may have been changed while the target was saving.
    await (isLastStep
      ? source.undo()
      : source.execute({ type: 'card:add', cards, to: { columnId: cards[0].columnId } }))
  } else if (addition.ok && !deletion.ok) {
    await target.deleteCards(addition.patch?.cards.map((change) => change.id) ?? newIds)
  }

  return addition.ok ? deletion : addition
}
