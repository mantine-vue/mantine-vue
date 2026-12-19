import { factory } from '../../../core'
import PersonaPresenceComponent from './PersonaPresence.vue'
import type { PersonaPresenceFactory } from './PersonaPresence.types'

export const PersonaPresence = factory<PersonaPresenceFactory>(PersonaPresenceComponent)

export type {
  PersonaPresenceFactory,
  PersonaPresenceOwnProps,
  PersonaPresenceProps,
  PersonaPresenceStylesNames,
} from './PersonaPresence.types'
