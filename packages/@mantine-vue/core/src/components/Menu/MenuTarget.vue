<script setup lang="ts">
import { cloneVNode, h, nextTick, useAttrs, type VNodeChild } from 'vue'
import { useReactiveSlots } from '../../core'
import { PopoverTarget } from '../Popover'
import { usePopoverContext } from '../Popover/Popover.context'
import { useMenuContext } from './Menu.context'
import { focusableMenuItems } from './menu-utils'
import { one } from '../Popover/popover-utils'
import type { MenuSlots, MenuTargetProps } from './Menu.types'

defineOptions({
  name: 'MenuTarget',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<MenuTargetProps>(), {
  refProp: 'ref',
})

defineSlots<MenuSlots>()

const slots = useReactiveSlots()
const attrs = useAttrs()
const ctx = useMenuContext()
const popoverCtx = usePopoverContext()

// `Popover.Target` assigns the target id, so the element is found through it.
ctx.setTargetElement(() => document.getElementById(popoverCtx.getTargetId()))

/** Clones the child with the trigger handlers merged in. */
function renderChild(): VNodeChild {
  const child = one({ default: slots.default }, 'Menu.Target')

  return cloneVNode(
    child,
    {
      onClick: () => {
        if (ctx.trigger === 'click') {
          ctx.toggleDropdown()
        } else if (ctx.trigger === 'click-hover') {
          // A click pins the menu open: leaving the target no longer closes it.
          ctx.setOpenedViaClick(true)
          if (!ctx.opened) {
            ctx.openDropdown()
          }
        }
      },
      onMouseenter: () => {
        if (ctx.trigger === 'hover' || ctx.trigger === 'click-hover') {
          ctx.openDropdown()
        }
      },
      onMouseleave: () => {
        if (ctx.trigger === 'hover' || (ctx.trigger === 'click-hover' && !ctx.openedViaClick)) {
          ctx.closeDropdown()
        }
      },
      onKeydown: (event: KeyboardEvent) => {
        // The menu pattern opens on ArrowDown and moves straight to the first item.
        if (event.key === 'ArrowDown') {
          event.preventDefault()
          ctx.openDropdown()
          nextTick(() =>
            focusableMenuItems(document.querySelector('[data-menu-dropdown]'))[0]?.focus(),
          )
        }
      },
    },
    true,
  )
}

/**
 * Rendered through `<component :is>` rather than as markup: `Popover.Target` clones its
 * child, so the cloned element has to be its literal slot content. A template
 * `<slot />` inside it would hand down a fragment instead.
 */
const renderTarget = () =>
  h(PopoverTarget, { ...attrs, refProp: props.refProp }, { default: renderChild })
</script>

<template>
  <component :is="renderTarget" />
</template>
