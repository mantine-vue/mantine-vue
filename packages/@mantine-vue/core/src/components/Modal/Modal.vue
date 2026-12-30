<script setup lang="ts">
import { computed, useAttrs, watch } from 'vue'
import {
  getDefaultZIndex,
  hasNode,
  resolveNode,
  useProps,
  useReactiveSlots,
  toMountableNode,
} from '../../core'
import { useModalStackContext } from './Modal.context'
import {
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalHeader,
  ModalOverlay,
  ModalTitle,
} from './Modal.compound'
import ModalRoot from './ModalRoot.vue'
import type { ModalProps, ModalSlots } from './Modal.types'

defineOptions({
  name: 'Modal',
  inheritAttrs: false,
})

/**
 * `title` keeps `undefined` because `MantineNode` resolves to a runtime type array
 * containing `Boolean` – a cast to `false` would make `resolveNode` ignore the slot.
 * Everything else is forwarded to `Modal.Root` through the fallthrough attributes.
 */
const props = withDefaults(defineProps<ModalProps>(), {
  keepMounted: false,
  // Inherited from `ModalBaseOwnProps` and defaulting to `true` there. Vue casts an
  // undeclared-default boolean to `false`, which would then be forwarded and shadow the
  // real default, so each one has to stay `undefined` here.
  lockScroll: undefined,
  trapFocus: undefined,
  withinPortal: undefined,
  closeOnClickOutside: undefined,
  closeOnEscape: undefined,
  returnFocus: undefined,
  title: undefined,
  withOverlay: true,
  withCloseButton: true,
  stackId: undefined,
  zIndex: undefined,
})

defineSlots<ModalSlots>()

const emit = defineEmits<{ close: [] }>()

const slots = useReactiveSlots()
const attrs = useAttrs()

/** Theme `defaultProps` of `Modal`; explicit props and attributes take precedence. */
const themeProps = useProps('Modal', null, {} as Record<string, any>)

/** `null` outside a `Modal.Stack`, which is the normal case for a lone modal. */
const stackCtx = useModalStackContext()

// Register/deregister with the stack when opened changes
watch(
  () => props.opened,
  (opened) => {
    if (stackCtx && props.stackId) {
      if (opened) {
        stackCtx.addModal(
          props.stackId,
          typeof props.zIndex === 'number' ? props.zIndex : getDefaultZIndex('modal'),
        )
      } else {
        stackCtx.removeModal(props.stackId)
      }
    }
  },
  { immediate: true },
)

/** Inside a stack the z-index is derived from the position, so modals layer correctly. */
const resolvedZIndex = computed(() => {
  if (stackCtx && props.stackId) {
    return stackCtx.getZIndex(props.stackId)
  }

  return props.zIndex
})

/** Only the modal on top of the stack reacts to `Escape` and traps focus. */
const stackProps = computed(() => {
  if (!stackCtx || !props.stackId) {
    return {}
  }

  const isCurrent = stackCtx.currentId === props.stackId

  return {
    closeOnEscape: isCurrent,
    trapFocus: isCurrent,
    __handledEscapeEvents: stackCtx.handledEscapeEvents,
  }
})

/** One overlay for the whole stack: only the topmost modal renders it. */
const overlayVisible = computed(() => {
  if (!props.withOverlay) {
    return false
  }

  if (stackCtx && props.stackId) {
    return stackCtx.currentId === props.stackId
  }

  return props.opened
})

/** Modals below the top of the stack stay mounted but hidden. */
const contentHidden = computed(() => {
  if (stackCtx && props.stackId && props.opened) {
    return props.stackId !== stackCtx.currentId
  }

  return false
})

/** Inside a stack the overlay must not re-animate as modals open on top of it. */
const overlayTransitionProps = computed(() =>
  stackCtx && props.stackId ? { duration: 0 } : undefined,
)

/**
 * `Modal` declares every `Modal.Root` prop, so they no longer arrive as fallthrough
 * attributes and have to be forwarded explicitly. Only the props `Modal` consumes
 * itself are held back.
 */
const MODAL_ONLY_PROPS = [
  'title',
  'withOverlay',
  'overlayProps',
  'withCloseButton',
  'closeButtonProps',
  'stackId',
  'zIndex',
  'opened',
  'keepMounted',
] as const

const rootProps = computed(() => {
  const result: Record<string, unknown> = {}

  for (const key of Object.keys(props)) {
    // Unset props leave room for the theme `defaultProps` bound before them.
    const value = (props as Record<string, unknown>)[key]
    if (value !== undefined && !(MODAL_ONLY_PROPS as readonly string[]).includes(key)) {
      result[key] = (props as Record<string, unknown>)[key]
    }
  }

  return result
})

const title = computed(() => resolveNode(props.title, slots.title))

/** The header exists for the title, the close button, or both. */
const withHeader = computed(() => hasNode(title.value) || props.withCloseButton)

/** The title is renderable content, which cannot be interpolated as text. */
const renderTitle = () => toMountableNode(title.value)
</script>

<template>
  <ModalRoot
    v-bind="{ ...themeProps, ...attrs, ...rootProps, ...stackProps }"
    :opened="props.opened"
    :keep-mounted="props.keepMounted"
    :z-index="resolvedZIndex"
    @close="emit('close')"
  >
    <ModalOverlay
      v-if="props.withOverlay"
      v-bind="props.overlayProps"
      :visible="overlayVisible"
      :transition-props="overlayTransitionProps"
    />

    <ModalContent :__hidden="contentHidden">
      <ModalHeader v-if="withHeader">
        <ModalTitle v-if="hasNode(title)">
          <component :is="renderTitle" />
        </ModalTitle>
        <ModalCloseButton v-if="props.withCloseButton" v-bind="props.closeButtonProps" />
      </ModalHeader>

      <ModalBody>
        <slot />
      </ModalBody>
    </ModalContent>
  </ModalRoot>
</template>
