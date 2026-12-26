<script setup lang="ts">
import { usePdfContext } from '../../PdfViewer.context'
import PdfAnnotationProperties from './PdfAnnotationProperties.vue'
import PdfComments from './PdfComments.vue'
import PdfFormEditor from './PdfFormEditor.vue'
import PdfFieldList from './PdfFieldList.vue'
import PdfFieldProperties from './PdfFieldProperties.vue'
import PdfPanelHeader from './PdfPanelHeader.vue'
import PdfSearchPanel from './PdfSearchPanel.vue'
import { PdfSlot } from './PdfSlot'

defineOptions({ name: 'PdfPanel' })

const { ui, labels, getStyles, slots, controller, compact } = usePdfContext()
const filling = () =>
  compact.value &&
  ui.mode.value === 'view' &&
  ui.panel.value === 'fields' &&
  controller.can('fillForms')
</script>

<template>
  <div v-if="ui.panel.value" v-bind="getStyles('sidebarContent')">
    <PdfPanelHeader
      :title="filling() ? labels.fillForm : labels.panels[ui.panel.value]"
      @close="ui.panel.value = null"
    />
    <PdfSlot v-if="slots.panel" name="panel" :payload="{ panel: ui.panel.value, controller, ui }" />
    <PdfSearchPanel v-else-if="ui.panel.value === 'search'" />
    <PdfComments v-else-if="ui.panel.value === 'comments'" />
    <PdfFormEditor v-else-if="filling()" />
    <PdfFieldList v-else-if="ui.panel.value === 'fields'" />
    <PdfFieldProperties v-else-if="ui.mode.value === 'forms'" />
    <PdfAnnotationProperties v-else />
  </div>
</template>
