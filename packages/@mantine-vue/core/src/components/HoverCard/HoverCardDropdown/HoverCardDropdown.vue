<script setup lang="ts">
import { useAttrs } from 'vue'
import { assignRef } from '@mantine-vue/hooks'
import { omitAttrs } from '../../../core'
import { PopoverDropdown } from '../../Popover'
import { useHoverCardContext } from '../HoverCard.context'
import type { HoverCardDropdownSlots } from './HoverCardDropdown.types'

defineOptions({ name: 'HoverCardDropdown', inheritAttrs: false })
defineSlots<HoverCardDropdownSlots>()

const attrs = useAttrs()
const ctx = useHoverCardContext()

/**
 * A consumer `@mouseenter`/`@mouseleave` listener reaches the element through the
 * `v-bind="attrs"` spread below and is merged with this handler by Vue automatically –
 * no dedicated callback prop is needed to let internal logic hook in as well.
 */
function handleMouseenter() {
  if (ctx.events.hover) ctx.openDropdown()
}

function handleMouseleave() {
  if (ctx.events.hover) ctx.closeDropdown()
}

const forwardedAttrs = () => omitAttrs(attrs, ['rootRef', 'onKeydownCapture'])

function assignRootRef(node: HTMLElement | null) {
  ctx.assignDropdown(node)
  assignRef(attrs.rootRef as any, node)
}

/** `Escape` pressed inside the dropdown always returns focus to the target. */
function handleKeydownCapture(event: KeyboardEvent) {
  ;(attrs as any).onKeydownCapture?.(event)
  if (event.key === 'Escape' && ctx.closeOnEscape && ctx.opened) {
    ctx.targetNode?.focus()
  }
}
</script>

<template>
  <PopoverDropdown
    v-bind="forwardedAttrs()"
    :root-ref="assignRootRef"
    :id="ctx.withRoles ? ctx.dropdownId : attrs.id"
    :role="ctx.withRoles ? ctx.role : attrs.role"
    @keydown.capture="handleKeydownCapture"
    @mouseenter="handleMouseenter"
    @mouseleave="handleMouseleave"
  >
    <slot />
  </PopoverDropdown>
</template>
