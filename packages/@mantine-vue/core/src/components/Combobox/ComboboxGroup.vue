<script setup lang="ts">
import { computed, useAttrs, type VNodeChild } from 'vue'
import { useId } from '@mantine-vue/hooks'
import { Box, useProps, toMountableNode } from '../../core'
import { useComboboxContext } from './Combobox.context'
import type { ComboboxGroupProps, ComboboxSlots } from './Combobox.types'

defineOptions({
  name: 'ComboboxGroup',
  inheritAttrs: false,
})

const rawProps = defineProps<ComboboxGroupProps>()
const props = useProps('ComboboxGroup', null, rawProps)

defineSlots<ComboboxSlots>()

const attrs = useAttrs()
const ctx = useComboboxContext()
const id = useId(props.id)

const groupStyles = computed(() =>
  ctx.getStyles('group', {
    className: attrs.class,
    style: attrs.style,
    classNames: props.classNames,
    styles: props.styles,
    props,
  }),
)

/** The label is renderable content, which cannot be interpolated as text. */
const renderLabel = (): VNodeChild => toMountableNode(props.label)
</script>

<template>
  <Box
    v-bind="{ ...attrs, ...groupStyles }"
    role="group"
    :aria-labelledby="props.label ? id : undefined"
  >
    <div
      v-if="props.label"
      :id="id"
      v-bind="
        ctx.getStyles('groupLabel', { classNames: props.classNames, styles: props.styles, props })
      "
    >
      <component :is="renderLabel" />
    </div>
    <slot />
  </Box>
</template>
