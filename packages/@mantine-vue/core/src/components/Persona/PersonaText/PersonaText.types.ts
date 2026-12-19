import type { VNodeChild } from 'vue'
import type { BoxMod, BoxProps, Factory, StylesApiProps } from '../../../core'

export type PersonaTextStylesNames = 'text'

export type PersonaTextLevel = 1 | 2 | 3 | 4

export interface PersonaTextSlots {
  /** Text content. String content is also set as `title` so the full text is available when the line is truncated */
  default?: () => VNodeChild
}

/** Props declared by `PersonaText` itself. See `PersonaTextProps` for the full public type. */
export interface PersonaTextOwnProps {
  /**
   * Text importance level. `1` is the primary line (person name), `2`–`4` are secondary lines
   * @default 1
   */
  level?: PersonaTextLevel

  /** Element modifiers transformed into `data-` attributes, for example, `{ 'data-size': 'xl' }`, falsy values are removed */
  mod?: BoxMod

  /** Class names applied to Persona elements. */
  classNames?: StylesApiProps<PersonaTextFactory>['classNames']

  /** Inline styles applied to Persona elements. */
  styles?: StylesApiProps<PersonaTextFactory>['styles']

  /** CSS variables applied to Persona elements. */
  vars?: StylesApiProps<PersonaTextFactory>['vars']
}

export interface PersonaTextProps
  extends Omit<BoxProps, keyof PersonaTextOwnProps>, PersonaTextOwnProps {}

export type PersonaTextFactory = Factory<{
  props: PersonaTextProps
  ref: HTMLDivElement
  slots: PersonaTextSlots
  element: 'div'
  stylesNames: PersonaTextStylesNames
  compound: true
}>
