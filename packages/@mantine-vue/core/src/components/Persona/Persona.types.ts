import type { VNode, VNodeChild } from 'vue'
import type {
  BoxMod,
  BoxProps,
  MantineElementType,
  MantineRadius,
  MantineSize,
  PolymorphicFactory,
  StylesApiProps,
} from '../../core'
import type { AvatarProps } from '../Avatar'
import type { PersonaAvatar } from './PersonaAvatar/PersonaAvatar'
import type { PersonaAvatarStylesNames } from './PersonaAvatar/PersonaAvatar.types'
import type { PersonaPresence } from './PersonaPresence/PersonaPresence'
import type { PersonaPresenceStylesNames } from './PersonaPresence/PersonaPresence.types'
import type { PersonaText } from './PersonaText/PersonaText'
import type { PersonaTextStylesNames } from './PersonaText/PersonaText.types'
import type { PersonaPresenceLabels, PersonaPresenceValue } from './resolve-presence'

export type PersonaStylesNames =
  | 'root'
  | 'avatarWrapper'
  | 'body'
  | PersonaAvatarStylesNames
  | PersonaPresenceStylesNames
  | PersonaTextStylesNames

export type PersonaCssVariables = {
  root:
    | '--persona-gap'
    | '--persona-presence-size'
    | '--persona-primary-fz'
    | '--persona-secondary-fz'
    | '--persona-presence-offset'
  presence: '--persona-presence-color' | '--persona-presence-ring-color'
}

/** Content of a `Persona` text line: a string or a VNode */
export type PersonaTextContent = string | number | VNode | null | false

export interface PersonaSlots {
  /** Custom content, replaces the default composition built from shorthand props */
  default?: () => VNodeChild

  /** Custom node rendered in place of the avatar */
  avatar?: () => VNodeChild
}

/** Props declared by `Persona` itself. See `PersonaProps` for the full public type. */
export interface PersonaOwnProps extends StylesApiProps<PersonaFactory> {
  /**
   * Root element or component rendered by `Persona`.
   * @default 'div'
   */
  component?: MantineElementType

  /** Primary text, usually the person name. Also drives avatar initials and color when the avatar has no image */
  name?: string

  /** Second line of text, for example the person role */
  secondaryText?: PersonaTextContent

  /** Third line of text, for example the person status */
  tertiaryText?: PersonaTextContent

  /** Fourth line of text */
  quaternaryText?: PersonaTextContent

  /** `Avatar` props (`src`, `name`, `color`, `radius`, ...) or a custom node rendered in place of the avatar, the `avatar` slot takes precedence. `false`, `null` and `''` render the default avatar */
  avatar?: AvatarProps | VNode | string | false | null

  /**
   * Presence badge: a status string or a configuration object `{ status, outOfOffice, processing }`. Use `'none'` to hide the badge
   * @default 'none'
   */
  presence?: PersonaPresenceValue

  /** Presence status labels announced by screen readers, for example `{ available: 'Verfügbar', outOfOffice: 'nicht im Büro' }`. Missing keys fall back to the default English labels, an empty string label renders no status text */
  labels?: PersonaPresenceLabels

  /**
   * If set, only the presence badge is displayed inline with the text, without an avatar
   * @default false
   */
  presenceOnly?: boolean

  /**
   * Controls avatar and text sizes
   * @default 'md'
   */
  size?: MantineSize

  /**
   * Text placement relative to the avatar
   * @default 'after'
   */
  textPosition?: 'after' | 'before' | 'below'

  /**
   * Text block alignment
   * @default 'start'
   */
  textAlignment?: 'start' | 'center'

  /** Key of `theme.radius` or any valid CSS value to set the avatar `border-radius`, `1000px` by default */
  radius?: MantineRadius

  /** Element modifiers transformed into `data-` attributes, for example, `{ 'data-size': 'xl' }`, falsy values are removed */
  mod?: BoxMod
}

export interface PersonaProps extends Omit<BoxProps, keyof PersonaOwnProps>, PersonaOwnProps {}

export type PersonaFactory = PolymorphicFactory<{
  props: Omit<PersonaProps, 'component'>
  slots: PersonaSlots
  ref: HTMLDivElement
  exposed: { rootElement: Element | null }
  defaultComponent: 'div'
  defaultRef: HTMLDivElement
  stylesNames: PersonaStylesNames
  vars: PersonaCssVariables
  staticComponents: {
    Avatar: typeof PersonaAvatar
    Presence: typeof PersonaPresence
    Text: typeof PersonaText
  }
}>
