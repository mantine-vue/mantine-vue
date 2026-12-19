import { polymorphicFactory } from '../../core'
import { PersonaAvatar } from './PersonaAvatar/PersonaAvatar'
import { PersonaPresence } from './PersonaPresence/PersonaPresence'
import { PersonaText } from './PersonaText/PersonaText'
import PersonaComponent, { varsResolver } from './Persona.vue'
import type { PersonaFactory } from './Persona.types'
import classes from './Persona.module.css'

export const Persona = polymorphicFactory<PersonaFactory>(PersonaComponent, {
  classes,
  varsResolver,
  Avatar: PersonaAvatar,
  Presence: PersonaPresence,
  Text: PersonaText,
})

export type {
  PersonaCssVariables,
  PersonaFactory,
  PersonaOwnProps,
  PersonaProps,
  PersonaSlots,
  PersonaStylesNames,
  PersonaTextContent,
} from './Persona.types'
