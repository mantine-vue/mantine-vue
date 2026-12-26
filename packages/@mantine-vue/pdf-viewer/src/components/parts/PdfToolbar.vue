<script setup lang="ts">
import { computed } from 'vue'
import { useResizeObserver } from '@mantine-vue/hooks'
import { Menu, SegmentedControl, UnstyledButton } from '@mantine-vue/core'
import type { PdfIconName } from '../../icons/icon-paths'
import type { PdfMode } from '../../composables/create-ui'
import { usePdfContext } from '../../PdfViewer.context'
import PdfActionIcon from './PdfActionIcon.vue'
import PdfButton from './PdfButton.vue'
import PdfMoreMenu from './PdfMoreMenu.vue'
import PdfPageNavigation from './PdfPageNavigation.vue'
import { PdfSlot } from './PdfSlot'
import PdfViewMenu from './PdfViewMenu.vue'
import PdfZoomControls from './PdfZoomControls.vue'

defineOptions({ name: 'PdfToolbar' })

const { controller, ui, config, labels, compact, getStyles, slots, runAction, fullscreen } =
  usePdfContext()

const { ref: toolbar, rect } = useResizeObserver<HTMLElement>()
const narrow = computed(() => rect.value.width > 0 && rect.value.width < 1100)
const condensed = computed(
  () => !compact.value && sections.value.more && rect.value.width > 0 && rect.value.width < 850,
)
const isReady = computed(() => controller.status.value === 'ready')
const sections = computed(() => config.value.sections)
const canChange = computed(() => !controller.readOnly.value)

const MODE_ICONS: Record<PdfMode, PdfIconName> = {
  view: 'hand',
  annotate: 'comments',
  forms: 'form',
  edit: 'content',
  pages: 'thumbnails',
  sign: 'signature',
  protect: 'shield',
}

const modes = computed(() =>
  config.value.modes.map((mode) => ({ value: mode, label: labels.value.modes[mode] })),
)

function toggleSidebar() {
  ui.sidebar.value = ui.sidebar.value ? null : 'thumbnails'
}
</script>

<template>
  <div
    :data-tiny="(rect.width > 0 && rect.width < 335) || undefined"
    ref="toolbar"
    v-bind="getStyles('toolbar')"
    role="group"
    :aria-label="labels.toolbar"
  >
    <slot>
      <div v-bind="getStyles('toolbarGroup')">
        <PdfSlot v-if="slots.toolbarStart" name="toolbarStart" :payload="{ controller, ui }" />
        <PdfButton
          v-if="isReady && sections.sidebar"
          icon="sidebar"
          :label="labels.sidebar"
          :active="!!ui.sidebar.value"
          @click="toggleSidebar"
        />
        <PdfButton
          v-if="sections.open && controller.can('open') && !compact"
          icon="open"
          :label="labels.openFile"
          @click="runAction('open')"
        />
        <PdfPageNavigation v-if="isReady && sections.pageNavigation" />
        <PdfZoomControls v-if="isReady && sections.zoom" />
      </div>
      <div
        v-if="isReady && sections.modes && modes.length > 1"
        v-bind="getStyles('toolbarGroup')"
        data-center
      >
        <Menu
          v-if="compact || narrow"
          position="bottom"
          shadow="md"
          :with-initial-focus-placeholder="false"
        >
          <Menu.Target>
            <UnstyledButton
              v-bind="getStyles('zoomValue')"
              :aria-label="`${labels.mode}: ${labels.modes[ui.mode.value]}`"
            >
              <PdfActionIcon :icon="MODE_ICONS[ui.mode.value]" />
              <span v-if="!compact">{{ labels.modes[ui.mode.value] }}</span>
              <PdfActionIcon icon="chevronDown" :size="12" />
            </UnstyledButton>
          </Menu.Target>
          <Menu.Dropdown>
            <Menu.Item
              v-for="mode in modes"
              :key="mode.value"
              role="menuitemradio"
              :aria-checked="ui.mode.value === mode.value"
              @click="ui.setMode(mode.value)"
            >
              <template #leftSection
                ><PdfActionIcon :icon="MODE_ICONS[mode.value]" :size="16"
              /></template>
              {{ mode.label }}
            </Menu.Item>
          </Menu.Dropdown>
        </Menu>
        <SegmentedControl
          v-else
          :model-value="ui.mode.value"
          :data="modes"
          size="xs"
          :aria-label="labels.mode"
          @update:model-value="ui.setMode($event as PdfMode)"
        />
      </div>
      <div v-bind="getStyles('toolbarGroup')" data-end>
        <PdfSlot v-if="slots.toolbarEnd" name="toolbarEnd" :payload="{ controller, ui }" />
        <template v-if="isReady">
          <template v-if="sections.history && canChange && !compact && !condensed">
            <PdfButton
              icon="undo"
              :label="labels.undo"
              :disabled="!controller.history.canUndo()"
              @click="runAction('undo')"
            />
            <PdfButton
              icon="redo"
              :label="labels.redo"
              :disabled="!controller.history.canRedo()"
              @click="runAction('redo')"
            />
          </template>
          <PdfButton
            v-if="sections.search"
            icon="search"
            :label="labels.search"
            :active="ui.panel.value === 'search'"
            @click="ui.togglePanel('search')"
          />
          <PdfButton
            v-if="sections.comments && !compact && !condensed"
            icon="comments"
            :label="labels.panels.comments"
            :active="ui.panel.value === 'comments'"
            @click="ui.togglePanel('comments')"
          />
          <PdfViewMenu v-if="sections.viewMenu" />
          <template v-if="!compact && !condensed">
            <PdfButton
              v-if="sections.print && controller.can('print')"
              icon="print"
              :label="labels.print"
              @click="runAction('print')"
            />
            <PdfButton
              v-if="sections.download && controller.can('download')"
              icon="download"
              :label="labels.download"
              @click="runAction('download')"
            />
          </template>
        </template>
        <PdfButton
          v-if="sections.fullscreen && fullscreen"
          icon="exitFullscreen"
          :label="labels.exitFullscreen"
          @click="runAction('fullscreen')"
        />
        <PdfMoreMenu v-if="sections.more" :condensed="condensed" />
      </div>
    </slot>
  </div>
</template>
