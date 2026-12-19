import type { BoxMod, BoxProps, Factory, StylesApiProps } from '../../../core'
import type { PersonaPresenceLabels, PersonaPresenceValue } from '../resolve-presence'

export type PersonaPresenceStylesNames = 'presence'

/** Props declared by `PersonaPresence` itself. See `PersonaPresenceProps` for the full public type. */
export interface PersonaPresenceOwnProps {
  /** Presence status string or configuration object */
  presence?: PersonaPresenceValue

  /** Status labels announced by screen readers. Keys set here take precedence over the `labels` of the parent `Persona`, which take precedence over theme default `labels`. An empty string label renders no status text */
  labels?: PersonaPresenceLabels

  /** Element modifiers transformed into `data-` attributes, for example, `{ 'data-size': 'xl' }`, falsy values are removed */
  mod?: BoxMod

  /** Class names applied to Persona elements. */
  classNames?: StylesApiProps<PersonaPresenceFactory>['classNames']

  /** Inline styles applied to Persona elements. */
  styles?: StylesApiProps<PersonaPresenceFactory>['styles']

  /** CSS variables applied to Persona elements. */
  vars?: StylesApiProps<PersonaPresenceFactory>['vars']
}

export interface PersonaPresenceProps
  extends Omit<BoxProps, keyof PersonaPresenceOwnProps>, PersonaPresenceOwnProps {}

export type PersonaPresenceFactory = Factory<{
  props: PersonaPresenceProps
  ref: HTMLSpanElement
  element: 'span'
  stylesNames: PersonaPresenceStylesNames
  compound: true
}>
