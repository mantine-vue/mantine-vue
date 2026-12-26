<script setup lang="ts">
import { Menu } from '@mantine-vue/core'
import { usePdfContext } from '../../PdfViewer.context'
import PdfActionIcon from './PdfActionIcon.vue'
import PdfButton from './PdfButton.vue'

defineOptions({ name: 'PdfViewMenu' })

const { controller, labels, ui, runAction, config, fullscreen } = usePdfContext()
const { view, annotations } = controller
</script>

<template>
  <Menu position="bottom-end" shadow="md" :with-initial-focus-placeholder="false">
    <Menu.Target>
      <PdfButton has-menu icon="view" :label="labels.viewMenu" />
    </Menu.Target>
    <Menu.Dropdown>
      <Menu.Label>{{ labels.scrolling }}</Menu.Label>
      <Menu.Item
        v-for="(label, mode) in labels.scrollModes"
        :key="mode"
        role="menuitemradio"
        :aria-checked="view.scrollMode.value === mode"
        @click="view.setScrollMode(mode)"
      >
        {{ label }}
        <template v-if="view.scrollMode.value === mode" #rightSection>
          <PdfActionIcon icon="check" :size="14" />
        </template>
      </Menu.Item>
      <Menu.Divider />
      <Menu.Label>{{ labels.layout }}</Menu.Label>
      <Menu.Item
        v-for="(label, spread) in labels.spreads"
        :key="spread"
        role="menuitemradio"
        :aria-checked="view.spread.value === spread"
        @click="view.setSpread(spread)"
      >
        {{ label }}
        <template v-if="view.spread.value === spread" #rightSection>
          <PdfActionIcon icon="check" :size="14" />
        </template>
      </Menu.Item>
      <Menu.Divider />
      <Menu.Item @click="view.rotate()">
        <template #leftSection><PdfActionIcon icon="rotateRight" :size="16" /></template>
        {{ labels.rotateView }}
      </Menu.Item>
      <Menu.Item
        role="menuitemcheckbox"
        :aria-checked="view.nightMode.value"
        @click="view.nightMode.value = !view.nightMode.value"
      >
        <template #leftSection><PdfActionIcon icon="moon" :size="16" /></template>
        {{ labels.nightMode }}
        <template v-if="view.nightMode.value" #rightSection>
          <PdfActionIcon icon="check" :size="14" />
        </template>
      </Menu.Item>
      <Menu.Item
        role="menuitemcheckbox"
        :aria-checked="annotations.isVisible.value"
        @click="annotations.isVisible.value = !annotations.isVisible.value"
      >
        <template #leftSection>
          <PdfActionIcon :icon="annotations.isVisible.value ? 'view' : 'viewOff'" :size="16" />
        </template>
        {{ labels.showAnnotations }}
        <template v-if="annotations.isVisible.value" #rightSection>
          <PdfActionIcon icon="check" :size="14" />
        </template>
      </Menu.Item>
      <Menu.Divider />
      <Menu.Item @click="ui.setTool('hand', { keep: true })">
        <template #leftSection><PdfActionIcon icon="hand" :size="16" /></template>
        {{ labels.tool.hand }}
      </Menu.Item>
      <Menu.Item @click="ui.setTool('marqueeZoom')">
        <template #leftSection><PdfActionIcon icon="marqueeZoom" :size="16" /></template>
        {{ labels.tool.marqueeZoom }}
      </Menu.Item>
      <Menu.Item v-if="controller.can('copy')" @click="ui.setTool('snapshot')">
        <template #leftSection><PdfActionIcon icon="snapshot" :size="16" /></template>
        {{ labels.tool.snapshot }}
      </Menu.Item>
      <Menu.Divider />
      <Menu.Item @click="runAction('present')">
        <template #leftSection><PdfActionIcon icon="present" :size="16" /></template>
        {{ labels.present }}
      </Menu.Item>
      <Menu.Item v-if="config.sections.fullscreen" @click="runAction('fullscreen')">
        <template #leftSection>
          <PdfActionIcon :icon="fullscreen ? 'exitFullscreen' : 'fullscreen'" :size="16" />
        </template>
        {{ fullscreen ? labels.exitFullscreen : labels.fullscreen }}
      </Menu.Item>
    </Menu.Dropdown>
  </Menu>
</template>
