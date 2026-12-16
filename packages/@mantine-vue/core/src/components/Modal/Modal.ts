import {
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalHeader,
  ModalOverlay,
  ModalTitle,
} from './Modal.compound'
import { factory, withStaticApi } from '../../core'
import ModalComponent from './Modal.vue'
import type { ModalFactory } from './Modal.types'
import ModalRootComponent, { varsResolver } from './ModalRoot.vue'
import ModalStackComponent from './ModalStack.vue'
import classes from './Modal.module.css'

export const ModalRoot = withStaticApi(ModalRootComponent, { classes, varsResolver })
export const ModalStack = ModalStackComponent

export { ModalBody, ModalCloseButton, ModalContent, ModalHeader, ModalOverlay, ModalTitle }
export { useModalsStack } from './use-modals-stack'

export const Modal = factory<ModalFactory>(ModalComponent, {
  classes,
  varsResolver,
  Root: ModalRoot,
  Overlay: ModalOverlay,
  Content: ModalContent,
  Body: ModalBody,
  Header: ModalHeader,
  Title: ModalTitle,
  CloseButton: ModalCloseButton,
  Stack: ModalStack,
})

export type { ModalStackContextValue } from './Modal.context'
export type { UseModalsStackReturnType } from './use-modals-stack'

export type {
  ModalCompoundProps,
  ModalCssVariables,
  ModalEmits,
  ModalFactory,
  ModalProps,
  ModalRootProps,
  ModalRootSlots,
  ModalSlots,
  ModalStackSlots,
  ModalStylesNames,
} from './Modal.types'
