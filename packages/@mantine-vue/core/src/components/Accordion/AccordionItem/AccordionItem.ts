import { factory } from '../../../core'
import AccordionItemComponent from './AccordionItem.vue'
import type { AccordionItemFactory } from './AccordionItem.types'
import classes from '../Accordion.module.css'

export const AccordionItem = factory<AccordionItemFactory>(AccordionItemComponent, { classes })

export type {
  AccordionItemOwnProps,
  AccordionItemProps,
  AccordionItemSlots,
  AccordionItemStylesNames,
  AccordionItemFactory,
} from './AccordionItem.types'
