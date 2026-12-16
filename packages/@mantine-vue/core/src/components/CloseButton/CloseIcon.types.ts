import type { SVGAttributes } from 'vue'
import type { VueRefTarget } from '@mantine-vue/hooks'

/** Props declared by `CloseIcon` itself. See `CloseIconProps` for the full public type. */
export interface CloseIconOwnProps {
  /** Receives the root `svg` element. */
  rootRef?: VueRefTarget<SVGSVGElement>

  /** Icon width and height. @default 'var(--cb-icon-size, 70%)' */
  size?: string
}

export interface CloseIconProps
  extends Omit<SVGAttributes, keyof CloseIconOwnProps>, CloseIconOwnProps {}
