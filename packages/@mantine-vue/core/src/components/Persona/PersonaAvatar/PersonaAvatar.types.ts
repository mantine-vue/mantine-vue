import type { VNodeChild } from 'vue'
import type { Factory } from '../../../core'
import type { AvatarProps } from '../../Avatar'

export type PersonaAvatarStylesNames = 'avatar'

/**
 * `Avatar` props. `classNames` and `styles` target the inner `Avatar` selectors
 * (`root`, `image`, `placeholder`); use `Persona` `classNames.avatar` to target the avatar root
 * from the parent. Without `alt` the avatar is decorative (`alt=""`, hidden from assistive technologies)
 * because the name is rendered next to it
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface PersonaAvatarProps extends AvatarProps {}

export interface PersonaAvatarSlots {
  /** Avatar placeholder content */
  default?: () => VNodeChild
}

export type PersonaAvatarFactory = Factory<{
  props: PersonaAvatarProps
  ref: HTMLDivElement
  slots: PersonaAvatarSlots
  compound: true
}>
