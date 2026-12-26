<script setup lang="ts">
import { computed } from 'vue'
import { Menu, UnstyledButton } from '@mantine-vue/core'
import { usePdfContext } from '../../PdfViewer.context'
import PdfActionIcon from './PdfActionIcon.vue'
import PdfButton from './PdfButton.vue'

defineOptions({ name: 'PdfZoomControls' })

const { controller, labels, compact, config, getStyles } = usePdfContext()
const { view } = controller
const LEVELS = [0.5, 0.75, 1, 1.25, 1.5, 2, 4]

const format = (value: number) =>
  new Intl.NumberFormat(config.value.locale, { style: 'percent' }).format(value)
const current = computed(() => format(view.zoomFactor.value))
</script>

<template>
  <div v-bind="getStyles('zoom')" role="group" :aria-label="labels.zoom">
    <PdfButton v-if="!compact" icon="zoomOut" :label="labels.zoomOut" @click="view.zoomBy(-1)" />
    <Menu position="bottom" shadow="md" :with-initial-focus-placeholder="false">
      <Menu.Target>
        <UnstyledButton v-bind="getStyles('zoomValue')" :aria-label="`${labels.zoom}: ${current}`">
          {{ current }} <PdfActionIcon icon="chevronDown" :size="12" />
        </UnstyledButton>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Item
          v-for="mode in ['page-width', 'page-fit'] as const"
          :key="mode"
          role="menuitemradio"
          :aria-checked="view.zoom.value === mode"
          @click="view.setZoom(mode)"
        >
          {{ mode === 'page-width' ? labels.pageWidth : labels.pageFit }}
          <template v-if="view.zoom.value === mode" #rightSection>
            <PdfActionIcon icon="check" :size="14" />
          </template>
        </Menu.Item>
        <Menu.Item @click="view.setZoom(1)">{{ labels.actualSize }}</Menu.Item>
        <Menu.Divider />
        <Menu.Item v-for="level in LEVELS" :key="level" @click="view.setZoom(level)">
          {{ format(level) }}
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
    <PdfButton v-if="!compact" icon="zoomIn" :label="labels.zoomIn" @click="view.zoomBy(1)" />
  </div>
</template>
