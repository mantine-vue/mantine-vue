import { factory } from '../../../core'
import PaginationDotsComponent from './PaginationDots.vue'
import type { PaginationDotsFactory } from './PaginationDots.types'
import classes from '../Pagination.module.css'

export const PaginationDots = factory<PaginationDotsFactory>(PaginationDotsComponent, { classes })

export type {
  PaginationDotsFactory,
  PaginationDotsOwnProps,
  PaginationDotsProps,
  PaginationDotsSlots,
  PaginationDotsStylesNames,
} from './PaginationDots.types'
