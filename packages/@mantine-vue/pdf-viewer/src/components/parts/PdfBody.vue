<script setup lang="ts">
import { computed, ref } from 'vue'
import { Button, CloseButton, Loader, Progress, Text } from '@mantine-vue/core'
import type { PdfDraft } from '../../composables/use-pdf-viewer'
import { usePdfContext } from '../../PdfViewer.context'
import PdfActionIcon from './PdfActionIcon.vue'
import PdfOrganizer from './PdfOrganizer.vue'
import PdfPages from './PdfPages.vue'
import PdfPanel from './PdfPanel.vue'
import PdfResizer from './PdfResizer.vue'
import PdfSidebar from './PdfSidebar.vue'
import { PdfSlot } from './PdfSlot'

defineOptions({ name: 'PdfBody' })

const { controller, ui, labels, getStyles, slots, config, compact, runAction, draft } =
  usePdfContext()
const { status, view } = controller
const sidebarWidth = ref(240)
const panelWidth = ref(300)

const hasSidebar = computed(
  () =>
    status.value === 'ready' &&
    config.value.sections.sidebar &&
    !!ui.sidebar.value &&
    !view.presenting.value &&
    // The organizer shows the pages already.
    !(ui.mode.value === 'pages' && ui.sidebar.value === 'thumbnails'),
)
const hasPanel = computed(
  () =>
    status.value === 'ready' &&
    !!ui.panel.value &&
    !view.presenting.value &&
    ui.mode.value !== 'pages',
)
const percent = computed(() =>
  controller.progress.value === null ? null : Math.round(controller.progress.value * 100),
)

const formatDate = (value: string) =>
  new Date(value).toLocaleString(config.value.locale, { dateStyle: 'medium', timeStyle: 'short' })

async function restore(value: PdfDraft) {
  draft.value = null
  await controller.attempt(() => controller.drafts.restore(value))
}

function discard() {
  draft.value = null
  void controller.drafts.remove()
}

const isBusy = computed(() => controller.busy.value !== null)
</script>

<template>
  <div v-if="draft && status === 'ready'" v-bind="getStyles('banner')" role="status">
    <span>{{ labels.draftFound(formatDate(draft.savedAt)) }}</span>
    <Button size="compact-sm" @click="restore(draft!)">{{ labels.draftRestore }}</Button>
    <CloseButton
      size="sm"
      :aria-label="labels.draftDiscard"
      :title="labels.draftDiscard"
      @click="discard"
    />
  </div>
  <div
    v-bind="getStyles('body')"
    :data-searching="(compact && hasPanel && ui.panel.value === 'search') || undefined"
  >
    <div
      v-if="hasSidebar"
      v-bind="getStyles('sidebar', { style: compact ? undefined : { width: `${sidebarWidth}px` } })"
      role="complementary"
      :aria-label="labels.sidebar"
      @keydown.esc.self="ui.sidebar.value = null"
    >
      <PdfSidebar />
    </div>
    <PdfResizer v-if="hasSidebar && !compact" v-model="sidebarWidth" side="start" />

    <div v-bind="getStyles('main')">
      <template v-if="status === 'ready'">
        <PdfOrganizer v-if="ui.mode.value === 'pages' && !view.presenting.value" />
        <PdfPages v-else />
      </template>
      <div v-else-if="status === 'loading'" v-bind="getStyles('message')" role="status">
        <PdfSlot
          v-if="slots.loading"
          name="loading"
          :payload="{ controller, progress: controller.progress.value }"
        />
        <template v-else>
          <Loader v-if="percent === null" />
          <Progress v-else :value="percent" w="200" :aria-label="labels.loading" />
          <Text size="sm">
            {{ percent === null ? labels.loading : labels.loadingProgress(percent) }}
          </Text>
        </template>
      </div>
      <div v-else-if="status === 'error'" v-bind="getStyles('message')" role="alert">
        <PdfSlot
          v-if="slots.error"
          name="error"
          :payload="{ controller, error: controller.error.value }"
        />
        <template v-else>
          <PdfActionIcon icon="warning" :size="36" />
          <Text size="sm">{{ labels.errors[controller.error.value?.code ?? 'failed'] }}</Text>
          <Button
            v-if="config.sections.open && controller.can('open')"
            variant="default"
            size="sm"
            @click="runAction('open')"
          >
            {{ labels.openFile }}
          </Button>
        </template>
      </div>
      <div v-else v-bind="getStyles('message')">
        <PdfSlot v-if="slots.empty" name="empty" :payload="{ controller }" />
        <template v-else>
          <PdfActionIcon icon="file" :size="40" />
          <Text fw="600">{{ labels.emptyTitle }}</Text>
          <template v-if="config.sections.open && controller.can('open')">
            <Text size="sm">{{ labels.emptyText }}</Text>
            <Button size="sm" @click="runAction('open')">{{ labels.openFile }}</Button>
          </template>
        </template>
      </div>

      <div v-if="isBusy" v-bind="getStyles('busy')" role="status">
        <Loader size="xs" />
        <span>{{ labels.busy[controller.busy.value!] ?? labels.busy.editing }}</span>
      </div>
    </div>

    <PdfResizer v-if="hasPanel && !compact" v-model="panelWidth" side="end" />
    <div
      v-if="hasPanel"
      v-bind="getStyles('panel', { style: compact ? undefined : { width: `${panelWidth}px` } })"
      role="complementary"
      :aria-label="labels.panels[ui.panel.value!]"
    >
      <PdfPanel />
    </div>
  </div>
</template>
