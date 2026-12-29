<script setup lang="ts">
import type { VNodeChild } from 'vue'
import { useReactiveSlots, toMountableNode } from '@mantine-vue/core'
defineOptions({ name: 'FileIcon', inheritAttrs: false })
const props = defineProps<{
  fileName?: string
  getFileIcon?: (fileName: string) => VNodeChild
  fileIcon?: VNodeChild
}>()
interface FileIconSlots {
  fileIcon?: () => VNodeChild
  getFileIcon?: (input: { fileName: string }) => VNodeChild
}

defineSlots<FileIconSlots>()

const slots = useReactiveSlots<FileIconSlots>()
const renderIcon = () => {
  if (props.fileIcon) return toMountableNode(props.fileIcon)
  if (props.getFileIcon && props.fileName) return props.getFileIcon(props.fileName)
  if (slots.fileIcon) return slots.fileIcon()
  if (slots.getFileIcon && props.fileName) return slots.getFileIcon({ fileName: props.fileName })
  return null
}
</script>

<template>
  <span v-if="renderIcon()" v-bind="$attrs"><component :is="renderIcon" /></span>
</template>
