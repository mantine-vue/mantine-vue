<script setup lang="ts">
import { cloneVNode, h, useAttrs, type VNodeChild } from 'vue'
import { useReactiveSlots } from '../../core'
import { PopoverContextMenu } from '../Popover'
import { useMenuContext } from './Menu.context'
import type { MenuContextMenuProps, MenuSlots } from './Menu.types'

defineOptions({
  name: 'MenuContextMenu',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<MenuContextMenuProps>(), {
  disabled: false,
})

defineSlots<MenuSlots>()

const slots = useReactiveSlots()
const attrs = useAttrs()
const ctx = useMenuContext()

/** A plain click on the target closes the menu rather than reopening it. */
function renderChild(): VNodeChild {
  const children = slots.default?.() ?? []

  // The element the menu was opened on receives focus back when an item closes the menu.
  const rememberTarget = (event: Event) => {
    const target = event.currentTarget as HTMLElement | null
    ctx.setTargetElement(() => target)
  }

  return children.length === 1
    ? cloneVNode(
        children[0],
        {
          onClick: ctx.closeDropdownImmediately,
          onContextmenu: rememberTarget,
          onTouchstart: rememberTarget,
        },
        true,
      )
    : children
}

/**
 * Rendered through `<component :is>` rather than as markup: `Popover.ContextMenu` clones
 * its child, so the cloned element has to be its literal slot content.
 */
const renderTarget = () =>
  h(
    PopoverContextMenu,
    { ...attrs, disabled: props.disabled, longPressDelay: props.longPressDelay },
    { default: renderChild },
  )
</script>

<template>
  <component :is="renderTarget" />
</template>
