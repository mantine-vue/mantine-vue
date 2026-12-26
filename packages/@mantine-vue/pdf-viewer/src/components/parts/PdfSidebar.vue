<script setup lang="ts">
import { computed } from 'vue'
import type { PdfSidebarPanel } from '../../composables/create-ui'
import type { PdfIconName } from '../../icons/icon-paths'
import { usePdfContext } from '../../PdfViewer.context'
import PdfAttachments from './PdfAttachments.vue'
import PdfButton from './PdfButton.vue'
import PdfLayers from './PdfLayers.vue'
import PdfOutline from './PdfOutline.vue'
import PdfPageList from './PdfPageList.vue'
import PdfPanelHeader from './PdfPanelHeader.vue'
import PdfSignatureList from './PdfSignatureList.vue'
import { PdfSlot } from './PdfSlot'

defineOptions({ name: 'PdfSidebar' })

const { ui, config, labels, getStyles, slots, controller } = usePdfContext()

const ICONS: Record<PdfSidebarPanel, PdfIconName> = {
  thumbnails: 'thumbnails',
  outline: 'outline',
  attachments: 'attachment',
  layers: 'layers',
  signatures: 'certificate',
}

const panels = computed(() =>
  (Object.keys(ICONS) as PdfSidebarPanel[]).filter((name) => config.value.sections[name]),
)
</script>

<template>
  <div v-if="ui.sidebar.value" v-bind="getStyles('sidebarContent')">
    <PdfPanelHeader :title="labels.panels[ui.sidebar.value]" @close="ui.sidebar.value = null">
      <div v-bind="getStyles('sidebarTabs')" role="group" :aria-label="labels.sidebar">
        <PdfButton
          v-for="name in panels"
          :key="name"
          :icon="ICONS[name]"
          :label="labels.panels[name]"
          :active="ui.sidebar.value === name"
          :size="28"
          @click="ui.sidebar.value = name"
        />
      </div>
    </PdfPanelHeader>
    <PdfSlot
      v-if="slots.sidebar"
      name="sidebar"
      :payload="{ panel: ui.sidebar.value, controller, ui }"
    />
    <PdfPageList v-else-if="ui.sidebar.value === 'thumbnails'" />
    <PdfOutline v-else-if="ui.sidebar.value === 'outline'" />
    <PdfAttachments v-else-if="ui.sidebar.value === 'attachments'" />
    <PdfLayers v-else-if="ui.sidebar.value === 'layers'" />
    <PdfSignatureList v-else />
  </div>
</template>
