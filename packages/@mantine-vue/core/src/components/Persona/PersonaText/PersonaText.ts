import { factory } from '../../../core'
import PersonaTextComponent from './PersonaText.vue'
import type { PersonaTextFactory } from './PersonaText.types'

export const PersonaText = factory<PersonaTextFactory>(PersonaTextComponent)

export type {
  PersonaTextFactory,
  PersonaTextLevel,
  PersonaTextOwnProps,
  PersonaTextProps,
  PersonaTextSlots,
  PersonaTextStylesNames,
} from './PersonaText.types'
