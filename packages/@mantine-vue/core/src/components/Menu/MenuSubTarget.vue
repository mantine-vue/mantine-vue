<script setup lang="ts">
import { cloneVNode, h, useAttrs, type VNodeChild } from 'vue'
import { useDirection, useReactiveSlots } from '../../core'
import { PopoverTarget } from '../Popover'
import { useMenuContext } from './Menu.context'
import { focusFirstSubItem } from './menu-utils'
import { one } from '../Popover/popover-utils'
import type { MenuSlots, MenuSubTargetProps } from './Menu.types'

defineOptions({
  name: 'MenuSubTarget',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<MenuSubTargetProps>(), {
  refProp: 'ref',
})

defineSlots<MenuSlots>()

const slots = useReactiveSlots()
const attrs = useAttrs()
const ctx = useMenuContext()
const { dir } = useDirection()

const isItemDisabled = (event: Event) =>
  (event.currentTarget as HTMLElement).hasAttribute('data-disabled')

/** Clones the child with the submenu trigger handlers merged in. */
function renderChild(): VNodeChild {
  const child = one({ default: slots.default }, 'Menu.Sub.Target')

  return cloneVNode(
    child,
    {
      // `cloneVNode(..., true)` merges these with the child's own listeners, which run first.
      onClick: (event: MouseEvent) => {
        if (!isItemDisabled(event)) {
          ctx.toggleDropdown()
        }
      },
      onMouseenter: ctx.openDropdown,
      onMouseleave: ctx.closeDropdown,
      onKeydown: (event: KeyboardEvent) => {
        if (event.defaultPrevented || isItemDisabled(event)) {
          return
        }

        // The open key enters the submenu, mirroring the close key in `MenuSubDropdown`.
        if (event.key === (dir.value === 'rtl' ? 'ArrowLeft' : 'ArrowRight')) {
          event.preventDefault()

          if (!ctx.opened) {
            ctx.toggleDropdown()
          }

          focusFirstSubItem(event.currentTarget as HTMLElement)
        }
      },
    },
    true,
  )
}

/**
 * Rendered through `<component :is>` rather than as markup: `Popover.Target` clones its
 * child, so the cloned element has to be its literal slot content.
 */
const renderTarget = () =>
  h(PopoverTarget, { ...attrs, refProp: props.refProp }, { default: renderChild })
</script>

<template>
  <component :is="renderTarget" />
</template>
