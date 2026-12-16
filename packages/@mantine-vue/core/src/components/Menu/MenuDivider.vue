<script setup lang="ts">
import { computed, useAttrs } from 'vue'
import { Box, omitAttrs, useProps } from '../../core'
import { useMenuContext } from './Menu.context'
import type { MenuDividerProps } from './Menu.types'

defineOptions({
  name: 'MenuDivider',
  inheritAttrs: false,
})

defineProps<MenuDividerProps>()

const attrs = useAttrs()
const ctx = useMenuContext()
const resolved = useProps('MenuDivider', null, attrs as Record<string, any>)

const dividerStyles = computed(() =>
  ctx.getStyles('divider', {
    className: attrs.class,
    style: attrs.style,
    classNames: resolved.classNames,
    styles: resolved.styles,
    props: resolved,
  }),
)
</script>

<template>
  <Box
    v-bind="{ ...omitAttrs(resolved, ['classNames', 'styles']), ...dividerStyles }"
    role="separator"
  >
    <slot />
  </Box>
</template>
