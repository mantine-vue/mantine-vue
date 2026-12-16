import { inject, provide, type InjectionKey } from 'vue'
import { createSafeContext } from '../../core'

export interface ModalContextValue {
  /** Styles API accessor of the owning `Modal.Root`. */
  getStyles: any

  /** Whether the modal covers the whole viewport. */
  fullScreen: boolean

  /** Vertical offset of the modal, needed by the content to size its scroll area. */
  yOffset?: string | number

  /** Component used to render the scrollable area of the content. */
  scrollAreaComponent?: any
}

export const [provideModalContext, useModalContext] = createSafeContext<ModalContextValue>(
  'Modal component was not found in tree',
)

export interface ModalStackContextValue {
  /** Ids of the modals currently open, in the order they were opened. */
  stack: string[]

  /** Adds a modal to the stack. */
  addModal: (id: string, zIndex: string | number) => void

  /** Removes a modal from the stack. */
  removeModal: (id: string) => void

  /** `z-index` of a modal, derived from its position in the stack. */
  getZIndex: (id: string) => string

  /** Id of the modal on top of the stack. */
  currentId: string

  /** Highest `z-index` any modal of the stack has asked for. */
  maxZIndex: string | number

  /** Escape events already handled by the top modal in this stack. */
  handledEscapeEvents: WeakSet<KeyboardEvent>
}

export const ModalStackContextKey: InjectionKey<ModalStackContextValue> =
  Symbol('ModalStackContext')

/** Returns `null` outside a `Modal.Stack`, which is the normal case for a lone modal. */
export function useModalStackContext(): ModalStackContextValue | null {
  return inject(ModalStackContextKey, null)
}

export function provideModalStackContext(value: ModalStackContextValue) {
  provide(ModalStackContextKey, value)
}
