<script setup lang="ts">
import type { RootRefProps } from '../../../core'
import { ref, computed, useAttrs } from 'vue'
import { assignRef } from '@mantine-vue/hooks'
import { Box } from '../../../core'
import { useSplitterContext } from '../Splitter.context'
import type { SplitterPaneOwnProps, SplitterPaneSlots } from './SplitterPane.types'

defineOptions({
  name: 'SplitterPane',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<SplitterPaneOwnProps & RootRefProps<Element>>(), {
  rootRef: undefined,
  min: undefined,
  max: undefined,
  collapsible: false,
  collapseThreshold: undefined,
  __index: undefined,
})

defineSlots<SplitterPaneSlots>()

const attrs = useAttrs()
const context = useSplitterContext()

const index = computed(() => props.__index ?? 0)

/**
 * The splitter drives the layout through `flex-basis`, so panes share the row. Until the
 * splitter has measured its panes, the declared default size is used, so the first render
 * (and server rendering) already has the final layout.
 */
const sizeStyle = computed(() => ({
  flexBasis: `${context.sizes[index.value] ?? props.defaultSize ?? 0}%`,
}))

const paneStyles = computed(() =>
  context.getStyles('pane', {
    className: attrs.class,
    classNames: props.classNames,
    styles: props.styles,
    props,
  }),
)

const rootElement = ref<Element | null>(null)

const setRootRef = (node: Element | null) => {
  rootElement.value = node
  assignRef(props.rootRef, node)
}

defineExpose({ rootElement })
</script>

<template>
  <Box
    :rootRef="setRootRef"
    v-bind="{ ...attrs, ...paneStyles }"
    :mod="[{ collapsed: context.collapsed[index] || undefined }, props.mod]"
    :style="[paneStyles.style, sizeStyle, attrs.style]"
  >
    <slot />
  </Box>
</template>
