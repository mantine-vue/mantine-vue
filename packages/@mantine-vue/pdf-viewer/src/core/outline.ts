import type { PdfOutlineItem } from '../types'

export type PdfOutlineMove = 'up' | 'down' | 'indent' | 'outdent' | 'remove'

/** Changes one bookmark. */
export const updateOutlineItem = (
  items: PdfOutlineItem[],
  id: string,
  update: (item: PdfOutlineItem) => PdfOutlineItem,
): PdfOutlineItem[] =>
  items.map((item) =>
    item.id === id
      ? update(item)
      : item.children.length > 0
        ? { ...item, children: updateOutlineItem(item.children, id, update) }
        : item,
  )

/** Moves or removes a bookmark together with everything below it. */
export function moveOutlineItem(
  items: PdfOutlineItem[],
  id: string,
  action: PdfOutlineMove,
): PdfOutlineItem[] {
  const index = items.findIndex((item) => item.id === id)

  if (index !== -1) {
    const next = [...items]
    const [item] = next.splice(index, 1) as [PdfOutlineItem]

    if (action === 'up' || action === 'down') {
      next.splice(Math.max(0, index + (action === 'up' ? -1 : 1)), 0, item)
    } else if (action === 'indent') {
      const parent = next[index - 1]

      if (!parent) {
        return items
      }

      next[index - 1] = { ...parent, expanded: true, children: [...parent.children, item] }
    } else if (action === 'outdent') {
      // There is nothing above the first level.
      return items
    }

    return next
  }

  return items.flatMap((item) => {
    const child = item.children.find((entry) => entry.id === id)

    if (child && action === 'outdent') {
      return [{ ...item, children: item.children.filter((entry) => entry !== child) }, child]
    }

    return item.children.length > 0
      ? [{ ...item, children: moveOutlineItem(item.children, id, action) }]
      : [item]
  })
}

/** Ids of the bookmarks that the file shows closed. */
export const getCollapsedIds = (items: PdfOutlineItem[]): string[] =>
  items.flatMap(({ id, expanded, children }) => [
    ...(expanded === false && children.length > 0 ? [id] : []),
    ...getCollapsedIds(children),
  ])
