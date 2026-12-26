<script setup lang="ts">
import { onMounted, watch } from 'vue'
import { Checkbox } from '@mantine-vue/core'
import { usePdfContext } from '../../PdfViewer.context'

defineOptions({ name: 'PdfLayers' })

const { controller, labels, getStyles } = usePdfContext()
const { content } = controller

onMounted(content.loadLayers)
watch(controller.core.file, content.loadLayers)
</script>

<template>
  <div v-bind="getStyles('panelBody')">
    <p v-if="content.layers.value.length === 0" v-bind="getStyles('empty')">
      {{ labels.noLayers }}
    </p>
    <Checkbox
      v-for="layer in content.layers.value"
      :key="layer.id"
      :model-value="layer.visible"
      :label="layer.name"
      size="sm"
      mb="xs"
      @update:checked="controller.attempt(() => content.setLayerVisible(layer.id, $event))"
    />
  </div>
</template>
