<script setup lang="ts">
import type { RootRefProps } from '../../../core'
import { ref, computed, onBeforeUnmount, useAttrs, watch } from 'vue'
import { assignRef } from '@mantine-vue/hooks'
import { Box, useProps } from '../../../core'
import { useTabsContext } from '../Tabs.context'
import type { TabsPanelOwnProps, TabsPanelSlots } from './TabsPanel.types'

defineOptions({ name: 'TabsPanel', inheritAttrs: false })

const rawProps = withDefaults(defineProps<TabsPanelOwnProps & RootRefProps<Element>>(), {
  rootRef: undefined,
  keepMounted: false,
  mod: undefined,
  classNames: undefined,
  styles: undefined,
})
defineSlots<TabsPanelSlots>()

const attrs = useAttrs()
const ctx = useTabsContext()
const props = useProps('TabsPanel', null, rawProps)

let unregisterPanel: (() => void) | undefined
watch(
  () => props.value,
  (value) => {
    unregisterPanel?.()
    unregisterPanel = ctx.registerPanel(value)
  },
  { immediate: true },
)
onBeforeUnmount(() => unregisterPanel?.())
const active = computed(() => ctx.value === props.value)
const shouldRender = computed(() => ctx.keepMounted || props.keepMounted || active.value)
const panelStyles = computed(() => [
  attrs.style as any,
  !active.value ? { display: 'none' } : undefined,
])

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
    v-bind="{
      ...attrs,
      ...ctx.getStyles('panel', {
        className: attrs.class,
        classNames: props.classNames,
        styles: props.styles,
        style: panelStyles,
        props,
      }),
    }"
    :mod="[{ orientation: ctx.orientation }, props.mod]"
    role="tabpanel"
    :id="(attrs.id as string) ?? ctx.getPanelId(props.value)"
    :aria-labelledby="ctx.getTabId(props.value)"
  >
    <slot v-if="shouldRender" />
  </Box>
</template>
