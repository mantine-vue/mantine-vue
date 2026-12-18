<script setup lang="ts">
import { computed, useAttrs } from 'vue'
import { omitAttrs, useProps } from '../../core'
import { PopoverDropdown } from '../Popover'
import { usePopoverContext } from '../Popover/Popover.context'
import { useMenuContext } from './Menu.context'
import { call, focusAt, menuItems } from './menu-utils'
import { useMenuTypeAhead } from './use-menu-type-ahead'
import type { MenuDropdownProps, MenuSlots } from './Menu.types'

defineOptions({
  name: 'MenuDropdown',
  inheritAttrs: false,
})

defineProps<MenuDropdownProps>()

defineSlots<MenuSlots>()

const attrs = useAttrs()
const ctx = useMenuContext()

const typeAhead = useMenuTypeAhead({
  enabled: () => !ctx.hasSearch,
  opened: () => ctx.opened,
})

/**
 * The consumer handler is chained explicitly below, so it must not also reach the
 * element through the fallthrough attributes or it would fire twice.
 */
const resolved = useProps('MenuDropdown', null, attrs as Record<string, any>)

const popoverCtx = usePopoverContext()
ctx.setDropdownElement(() =>
  document.getElementById((resolved.id as string | undefined) ?? popoverCtx.getDropdownId()),
)

const dropdownAttrs = computed(() => omitAttrs(resolved, ['onKeydown', 'classNames', 'styles']))

const dropdownStyles = computed(() =>
  ctx.getStyles('dropdown', {
    className: attrs.class,
    style: attrs.style,
    classNames: resolved.classNames,
    styles: resolved.styles,
    props: resolved,
  }),
)

const onMouseenter = computed(() => (ctx.trigger !== 'click' ? ctx.openDropdown : undefined))
const onMouseleave = computed(() => (ctx.trigger !== 'click' ? ctx.closeDropdown : undefined))

function onKeydown(event: KeyboardEvent) {
  call((attrs as any).onKeydown, event)
  typeAhead(event, event.currentTarget as HTMLElement)

  // With a search field the keys belong to it, and `Menu.Search` drives the navigation.
  if (event.defaultPrevented || ctx.hasSearch) {
    return
  }

  const root = event.currentTarget as HTMLElement
  const active = document.activeElement as HTMLElement

  if (event.key === 'ArrowDown') {
    event.preventDefault()
    focusAt(root, active, 1, ctx.loop)
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    focusAt(root, active, -1, ctx.loop)
  } else if (event.key === 'Home') {
    event.preventDefault()
    menuItems(root)[0]?.focus()
  } else if (event.key === 'End') {
    event.preventDefault()
    menuItems(root).at(-1)?.focus()
  }
}

/**
 * Without it the focus trap would land on the first item and highlight it, which is not
 * what the menu pattern wants. A search field takes the focus instead.
 */
const withPlaceholder = computed(() => ctx.withInitialFocusPlaceholder && !ctx.hasSearch)
</script>

<template>
  <PopoverDropdown
    v-bind="{ ...dropdownAttrs, ...dropdownStyles }"
    role="menu"
    data-menu-dropdown=""
    @mouseenter="onMouseenter"
    @mouseleave="onMouseleave"
    @keydown="onKeydown"
  >
    <div
      v-if="withPlaceholder"
      role="presentation"
      :tabindex="-1"
      :data-autofocus="true"
      :data-mantine-stop-propagation="true"
      :style="{ outline: 0 }"
    />
    <slot />
  </PopoverDropdown>
</template>
