import type { VNodeChild } from 'vue'
import type { BoxProps, Factory } from '../../../core'

/** Formats the responsive layout label from the active page and the page count. */
export type PaginationFormatLabel = (input: { page: number; totalPages: number }) => VNodeChild

export interface PaginationLabelOwnProps {
  /** Label formatter, `Page {page} of {totalPages}` by default. */
  formatLabel?: PaginationFormatLabel
}

export type PaginationLabelProps = BoxProps & PaginationLabelOwnProps
export interface PaginationLabelSlots {
  /** Custom label content. */ default?: (scope: { active: number; total: number }) => VNodeChild
}

export type PaginationLabelStylesNames = 'label'

export type PaginationLabelFactory = Factory<{
  props: PaginationLabelProps
  slots: PaginationLabelSlots
  element: 'span'
}>
