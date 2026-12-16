<script setup lang="ts">
import { computed, useAttrs } from 'vue'
import { Box, omitAttrs, useProps } from '../../core'
import { useMenuContext } from './Menu.context'
import type { MenuLabelProps, MenuSlots } from './Menu.types'

defineOptions({
  name: 'MenuLabel',
  inheritAttrs: false,
})

defineProps<MenuLabelProps>()

defineSlots<MenuSlots>()

const attrs = useAttrs()
const ctx = useMenuContext()
const resolved = useProps('MenuLabel', null, attrs as Record<string, any>)

const labelStyles = computed(() =>
  ctx.getStyles('label', {
    className: attrs.class,
    style: attrs.style,
    classNames: resolved.classNames,
    styles: resolved.styles,
    props: resolved,
  }),
)
</script>

<template>
  <Box v-bind="{ ...omitAttrs(resolved, ['classNames', 'styles']), ...labelStyles }">
    <slot />
  </Box>
</template>
