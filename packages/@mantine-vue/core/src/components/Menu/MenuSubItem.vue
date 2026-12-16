<script setup lang="ts">
import { computed, h, useAttrs } from 'vue'
import { useProps } from '../../core'
import { AccordionChevron } from '../Accordion'
import MenuItem from './MenuItem.vue'
import type { MenuItemSlots, MenuSubItemProps } from './Menu.types'
import classes from './Menu.module.css'

defineOptions({
  name: 'MenuSubItem',
  inheritAttrs: false,
})

// Unset props stay `undefined`, so `MenuItem` applies its own defaults.
const rawProps = withDefaults(defineProps<MenuSubItemProps>(), {
  component: undefined,
  color: undefined,
  closeMenuOnClick: undefined,
  leftSection: undefined,
  rightSection: undefined,
  indicator: undefined,
  disabled: undefined,
  reserveIndicator: undefined,
})

defineSlots<MenuItemSlots>()

const attrs = useAttrs()
const props = useProps('MenuSubItem', null, rawProps)

/** The declared props, minus the unset ones, are handed on to `MenuItem`. */
const forwarded = computed(() =>
  Object.fromEntries(Object.entries(props).filter(([, value]) => value !== undefined)),
)

/** A custom right section replaces the chevron that marks the item as expandable. */
const rightSection = computed(
  () => props.rightSection ?? h(AccordionChevron, { class: classes.chevron, size: 14 }),
)
</script>

<template>
  <MenuItem
    v-bind="{ ...forwarded, ...attrs }"
    data-sub-menu-item=""
    :right-section="$slots.rightSection ? undefined : rightSection"
  >
    <template v-if="$slots.leftSection" #leftSection><slot name="leftSection" /></template>
    <template v-if="$slots.rightSection" #rightSection><slot name="rightSection" /></template>
    <slot />
  </MenuItem>
</template>
