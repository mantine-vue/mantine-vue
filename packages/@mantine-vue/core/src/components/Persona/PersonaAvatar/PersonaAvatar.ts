import { factory } from '../../../core'
import PersonaAvatarComponent from './PersonaAvatar.vue'
import type { PersonaAvatarFactory } from './PersonaAvatar.types'

export const PersonaAvatar = factory<PersonaAvatarFactory>(PersonaAvatarComponent)

export type {
  PersonaAvatarFactory,
  PersonaAvatarProps,
  PersonaAvatarSlots,
  PersonaAvatarStylesNames,
} from './PersonaAvatar.types'
