import type { VNodeChild } from 'vue'
import type { Primitive } from '../../../core'

/** Value held by a `Chip.Group`: an array in `multiple` mode, a single value otherwise. */
export type ChipGroupValue = Primitive | Primitive[]

export interface ChipGroupContextValue {
  /** Reports whether a given chip value is currently selected. */
  isChipSelected: (value: any) => boolean

  /** Called with a chip's change event and its original value when it is toggled. */
  onChange: (event: Event, inputValue?: unknown) => void

  /** Whether more than one chip can be selected at a time. */
  multiple?: boolean

  /** `name` shared by chips of a single-select group. */
  name?: string
}

export interface ChipGroupSlots {
  /** `Chip` components that belong to the group. */
  default?: () => VNodeChild
}

/** Props declared by `ChipGroup` itself. */
export interface ChipGroupProps {
  /**
   * If set, multiple chips can be selected at a time and the value is an array.
   *
   * @default false
   */
  multiple?: boolean

  /** Form field name for single-select groups. Generated when omitted. */
  name?: string

  /** Selected value, bound with `v-model`. */
  modelValue?: Primitive | Primitive[]

  /** Uncontrolled initial selected value. */
  defaultValue?: Primitive | Primitive[]
}
