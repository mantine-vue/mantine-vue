<script setup lang="ts">
import { computed, getCurrentInstance, h, inject, useAttrs, type VNodeChild } from 'vue'
import { useReactiveSlots } from '../../core'
import { RadioIcon } from '../Radio/RadioIcon'
import MenuItem from './MenuItem.vue'
import { useMenuContext } from './Menu.context'
import { isDataDisabled } from './menu-utils'
import { MenuRadioGroupKey } from './Menu.select-context'
import type { MenuRadioItemProps, MenuRadioItemSlots } from './Menu.types'

defineOptions({
  name: 'MenuRadioItem',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<MenuRadioItemProps>(), {
  checked: undefined,
  checkIcon: undefined,
  closeMenuOnClick: false,
})

defineSlots<MenuRadioItemSlots>()

const emit = defineEmits<{
  change: [value: string]
}>()

const slots = useReactiveSlots()
const attrs = useAttrs()

/** `null` outside a `Menu.RadioGroup`, in which case `checked` is read from the prop. */
const group = inject(MenuRadioGroupKey, null)
const menu = useMenuContext()

const instance = getCurrentInstance()

const checked = computed(() => props.checked ?? (group ? group.value === props.value : false))

/** An already checked item does nothing, and the item's own `onChange` wins. */
function select() {
  if (checked.value || isDataDisabled(attrs)) {
    return
  }

  if (instance?.vnode.props?.onChange) {
    emit('change', props.value)
  } else {
    group?.setValue(props.value)
  }
}

/** Prop, then scoped slot, then the menu-level icon, then a plain check mark. */
const checkIcon = computed(() =>
  slots.checkIcon
    ? slots.checkIcon({ checked: !!checked.value })
    : props.checkIcon !== undefined
      ? typeof props.checkIcon === 'function'
        ? (props.checkIcon as any)()
        : props.checkIcon
      : (menu.checkIcon ?? h(RadioIcon, { size: 5 })),
)

/** The space is always reserved unless alignment is off, so labels do not jump. */
const reserveIndicator = computed(() => menu.alignItemsLabels !== 'none' || checked.value)

const indicator = computed(() => (checked.value ? checkIcon.value : undefined) as VNodeChild)
</script>

<template>
  <MenuItem
    v-bind="attrs"
    role="menuitemradio"
    :aria-checked="checked"
    :reserve-indicator="reserveIndicator"
    :indicator="indicator"
    :close-menu-on-click="props.closeMenuOnClick"
    @click="select"
  >
    <template v-if="slots.leftSection" #leftSection><slot name="leftSection" /></template>
    <template v-if="slots.rightSection" #rightSection><slot name="rightSection" /></template>
    <slot />
  </MenuItem>
</template>
