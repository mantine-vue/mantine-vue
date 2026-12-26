<script setup lang="ts">
import { computed, nextTick } from 'vue'
import { Button, Menu, Select } from '@mantine-vue/core'
import { downloadBlob } from '../../composables/create-output'
import { pickFile, readImage } from '../../composables/create-files'
import { TOOL_TYPES, type PdfTool } from '../../composables/create-ui'
import type { PdfIconName } from '../../icons/icon-paths'
import type { PdfFormDataFormat } from '../../core/io/form-data'
import type { PdfFieldType } from '../../types'
import { usePdfContext } from '../../PdfViewer.context'
import PdfActionIcon from './PdfActionIcon.vue'
import PdfButton from './PdfButton.vue'
import PdfToolStrip from './PdfToolStrip.vue'
import PdfColorPopover from './PdfColorPopover.vue'
import { PdfSlot } from './PdfSlot'

defineOptions({ name: 'PdfToolRow' })

const { controller, ui, config, labels, getStyles, slots, tools, compact } = usePdfContext()
const { annotations, forms, content, security, signatures, view } = controller

async function checkCompactForm(event: MouseEvent) {
  const viewer = (event.currentTarget as HTMLElement).closest('[role="region"]')
  if (ui.checkForm().length && !slots.panel) {
    ui.panel.value = 'fields'
    await nextTick()
    viewer?.querySelector<HTMLElement>('[data-form-editor] [aria-invalid="true"]')?.focus()
  }
}

const ANNOTATE_GROUPS: PdfTool[][] = [
  ['select'],
  ['highlight', 'underline', 'strikeout', 'squiggly'],
  ['ink', 'eraser'],
  ['rectangle', 'ellipse', 'line', 'arrow', 'polyline', 'polygon', 'cloud'],
  ['note', 'text', 'stamp', 'image'],
  ['distance', 'perimeter', 'area'],
]
const FIELD_ICONS: Record<PdfFieldType, PdfIconName> = {
  text: 'field',
  number: 'number',
  date: 'calendar',
  checkbox: 'checkbox',
  radio: 'radio',
  dropdown: 'dropdown',
  listbox: 'listbox',
  signature: 'signature',
  button: 'button',
}

const isOffered = (tool: PdfTool) => !config.value.tools || config.value.tools.includes(tool)

const groups = computed(() =>
  controller.can('annotate')
    ? ANNOTATE_GROUPS.map((group) =>
        group.filter(
          (tool) =>
            tool === 'select' ||
            (isOffered(tool) && (tool !== 'note' || controller.can('comment'))),
        ),
      ).filter((group) => group.length > 0)
    : [],
)

/** Icon of a tool. All but two have the name of the tool. */
const getIcon = (tool: PdfTool) => tool as PdfIconName

async function useTool(tool: PdfTool, keep = false) {
  if (tool === 'stamp') {
    ui.dialog.value = 'stamp'
    return
  }

  if (tool === 'image') {
    await controller.attempt(async () => {
      const [file] = await pickFile('image/*')

      if (file) {
        const image = await readImage(file)

        ui.setTool('image')
        // An image starts with the size it has on a screen, unless it is larger than the page.
        ui.placement.value = {
          image: image.image,
          width: Math.min(300, image.width * 0.75),
          height: Math.min(300, image.width * 0.75) * (image.height / image.width),
        }
      }
    })
    return
  }

  ui.setTool(ui.tool.value === tool && tool !== 'select' ? 'select' : tool, {
    keep:
      keep ||
      [
        'ink',
        'eraser',
        'highlight',
        'underline',
        'strikeout',
        'squiggly',
        'redactText',
        'redactArea',
      ].includes(tool),
  })
}

/** Type of annotation that the current tool creates, for its color. */
const styledType = computed(() => {
  const type = TOOL_TYPES[ui.tool.value]

  return type && !['image', 'signature', 'link', 'note', 'redaction'].includes(type) ? type : null
})
const toolColor = computed(() =>
  styledType.value ? (annotations.styles.value[styledType.value]?.color ?? '#e03131') : null,
)

function setFieldTool(type: PdfFieldType) {
  const isActive = ui.tool.value === 'field' && ui.fieldType.value === type

  ui.fieldType.value = type
  ui.setTool(isActive ? 'select' : 'field')
}

async function importFormData() {
  await controller.attempt(async () => {
    const [file] = await pickFile('.json,.xfdf,.fdf')

    if (file) {
      ui.notify(labels.value.imported(forms.importData(await file.text())), 'success')
    }
  })
}

const exportFormData = (format: PdfFormDataFormat) =>
  controller.attempt(async () => {
    await forms.load()
    downloadBlob(
      new Blob([forms.exportData(format)], { type: 'text/plain' }),
      `${controller.name.value.replace(/\.pdf$/i, '')}.${format}`,
    )
  })

const isDesigning = computed(() => controller.can('designForms'))

/* Pages */

function startCrop() {
  const page = controller.pageList.value[view.pageIndex.value]

  if (page) {
    const rect = ui.getPageRect(page.id)!

    ui.setTool('crop')
    ui.crop.value = {
      pageId: page.id,
      rect: {
        x: rect.x + rect.width * 0.05,
        y: rect.y + rect.height * 0.05,
        width: rect.width * 0.9,
        height: rect.height * 0.9,
      },
    }
  }
}

function applyCrop(all: boolean) {
  const { value } = ui.crop

  if (value) {
    void controller.attempt(() =>
      controller.pages.crop(
        all ? controller.pageList.value.map(({ id }) => id) : value.pageId,
        value.rect,
      ),
    )
    ui.setTool('select')
  }
}

/* Redaction */

function applyRedactions() {
  ui.confirm({
    title: labels.value.applyRedactions,
    message: labels.value.applyRedactionsText(security.redactions.value.length),
    confirmLabel: labels.value.applyRedactions,
    danger: true,
    onConfirm: () =>
      void controller.attempt(async () => {
        const { count, rasterizedPages } = await security.applyRedactions()

        ui.notify(labels.value.redactDone(count, rasterizedPages.length), 'success')
      }),
  })
}

function sanitize() {
  ui.confirm({
    title: labels.value.sanitize,
    message: labels.value.sanitizeText,
    confirmLabel: labels.value.sanitize,
    danger: true,
    onConfirm: () =>
      void controller.attempt(async () => {
        await security.sanitize()
        ui.notify(labels.value.sanitizeDone, 'success')
      }),
  })
}

function openSignature() {
  ui.signingField.value = null
  ui.dialog.value = 'signature'
}

const hint = computed(() =>
  ['polyline', 'polygon', 'cloud', 'perimeter', 'area'].includes(ui.tool.value)
    ? labels.value.finishShape
    : ui.tool.value === 'signature'
      ? labels.value.signaturePlace
      : ui.tool.value === 'content'
        ? labels.value.contentHint
        : null,
)

const signerOptions = computed(() =>
  signatures.signers.value.map(({ signer, open }) => ({
    value: signer,
    label: `${signer} · ${labels.value.signerOpen(open.length)}`,
  })),
)

function showNextField(signer: string | null) {
  const next = forms.getOpenFields(signer ?? undefined)[0]

  if (next) {
    ui.showField(next.name)
  }
}
</script>

<template>
  <PdfToolStrip :label="labels.tools">
    <template v-if="ui.mode.value === 'annotate'">
      <div v-for="(group, index) in groups" :key="index" v-bind="getStyles('toolGroup')">
        <PdfButton
          v-for="tool in group"
          :key="tool"
          :icon="getIcon(tool)"
          :with-label="!compact && tool === group[0] && tool !== 'select'"
          :label="labels.tool[tool]"
          :active="ui.tool.value === tool"
          @click="useTool(tool)"
          @dblclick="useTool(tool, true)"
        />
      </div>
      <PdfColorPopover
        v-if="styledType && toolColor"
        :label="labels.color"
        :model-value="toolColor"
        @update:model-value="$event && annotations.setStyle(styledType, { color: $event })"
      />
      <PdfButton
        v-if="['distance', 'perimeter', 'area'].includes(ui.tool.value)"
        icon="scale"
        :label="labels.scaleTitle"
        @click="ui.dialog.value = 'scale'"
      />
      <PdfButton
        icon="sliders"
        :label="labels.panels.properties"
        :active="ui.panel.value === 'properties'"
        @click="ui.togglePanel('properties')"
      />
    </template>

    <template v-else-if="ui.mode.value === 'forms'">
      <template v-if="isDesigning">
        <div v-bind="getStyles('toolGroup')">
          <PdfButton
            icon="select"
            :label="labels.tool.select"
            :active="ui.tool.value === 'select'"
            @click="ui.setTool('select')"
          />
          <PdfButton
            v-for="(icon, type) in FIELD_ICONS"
            :key="type"
            :icon="icon"
            :label="labels.fieldTypes[type]"
            :active="ui.tool.value === 'field' && ui.fieldType.value === type"
            @click="setFieldTool(type)"
          />
        </div>
        <div v-bind="getStyles('toolGroup')">
          <PdfButton
            icon="outline"
            :label="labels.panels.fields"
            :active="ui.panel.value === 'fields'"
            @click="ui.togglePanel('fields')"
          />
          <PdfButton
            icon="sliders"
            :label="labels.panels.properties"
            :active="ui.panel.value === 'properties'"
            @click="ui.togglePanel('properties')"
          />
        </div>
      </template>
      <Button size="compact-sm" variant="default" @click="ui.checkForm()">{{
        labels.checkForm
      }}</Button>
      <Menu position="bottom" shadow="md" :with-initial-focus-placeholder="false">
        <Menu.Target
          ><PdfButton has-menu icon="extract" :label="labels.exportFormData"
        /></Menu.Target>
        <Menu.Dropdown>
          <Menu.Item v-if="controller.can('fillForms')" @click="importFormData">
            <template #leftSection><PdfActionIcon icon="insertFile" :size="16" /></template>
            {{ labels.importFormData }}
          </Menu.Item>
          <template v-if="controller.can('export')">
            <Menu.Label>{{ labels.exportFormData }}</Menu.Label>
            <Menu.Item
              v-for="format in ['json', 'xfdf', 'fdf', 'csv'] as const"
              :key="format"
              @click="exportFormData(format)"
            >
              {{ format.toUpperCase() }}
            </Menu.Item>
          </template>
          <template v-if="controller.can('fillForms')">
            <Menu.Divider />
            <Menu.Item color="red" @click="controller.attempt(() => forms.reset())">{{
              labels.resetForm
            }}</Menu.Item>
          </template>
        </Menu.Dropdown>
      </Menu>
    </template>

    <template v-else-if="ui.mode.value === 'edit'">
      <div v-bind="getStyles('toolGroup')">
        <PdfButton
          icon="select"
          :label="labels.tool.select"
          :active="ui.tool.value === 'select'"
          @click="ui.setTool('select')"
        />
        <template v-if="content.canEdit.value">
          <PdfButton
            icon="content"
            :label="labels.tool.content"
            :active="ui.tool.value === 'content'"
            @click="ui.setTool('content')"
          />
          <PdfButton
            icon="addText"
            :label="labels.tool.addText"
            :active="ui.tool.value === 'addText'"
            @click="ui.setTool('addText')"
          />
        </template>
        <template v-if="controller.can('annotate')">
          <PdfButton
            icon="image"
            :label="labels.tool.image"
            :active="ui.tool.value === 'image'"
            @click="useTool('image')"
          />
          <PdfButton
            icon="link"
            :label="labels.tool.link"
            :active="ui.tool.value === 'link'"
            @click="ui.setTool('link')"
          />
        </template>
        <PdfButton
          v-if="controller.can('organizePages')"
          icon="crop"
          :label="labels.tool.crop"
          :active="ui.tool.value === 'crop'"
          @click="startCrop"
        />
      </div>
      <template v-if="ui.crop.value">
        <Button size="compact-sm" @click="applyCrop(false)">{{ labels.apply }}</Button>
        <Button size="compact-sm" variant="default" @click="applyCrop(true)">{{
          labels.cropAll
        }}</Button>
        <Button
          size="compact-sm"
          variant="subtle"
          color="gray"
          @click="
            (controller.attempt(() => controller.pages.crop(ui.crop.value!.pageId, null)),
            ui.setTool('select'))
          "
          >{{ labels.resetCrop }}</Button
        >
        <Button size="compact-sm" variant="subtle" color="gray" @click="ui.setTool('select')">{{
          labels.cancel
        }}</Button>
      </template>
      <div v-else v-bind="getStyles('toolGroup')">
        <PdfButton
          v-if="controller.can('editContent')"
          icon="design"
          :label="labels.designTitle"
          @click="ui.dialog.value = 'design'"
        />
        <PdfButton
          v-if="controller.core.ocr && controller.can('editContent')"
          icon="recognize"
          :label="labels.recognizeText"
          @click="ui.dialog.value = 'recognize'"
        />
        <PdfButton icon="info" :label="labels.properties" @click="ui.dialog.value = 'metadata'" />
      </div>
    </template>

    <template v-else-if="ui.mode.value === 'sign'">
      <template v-if="controller.can('sign')">
        <Button size="compact-sm" @click="openSignature">
          <template #leftSection><PdfActionIcon icon="signature" :size="16" /></template>
          {{ labels.signatureTitle }}
        </Button>
        <Button size="compact-sm" variant="default" @click="ui.dialog.value = 'digitalSignature'">
          <template #leftSection><PdfActionIcon icon="certificate" :size="16" /></template>
          {{ labels.digitalTitle }}
        </Button>
      </template>
      <Button size="compact-sm" variant="default" @click="ui.sidebar.value = 'signatures'">
        <template #leftSection><PdfActionIcon icon="shield" :size="16" /></template>
        {{ labels.verify }}
      </Button>
      <Select
        v-if="signerOptions.length > 0"
        size="xs"
        :data="signerOptions"
        :placeholder="labels.signers"
        :aria-label="labels.signers"
        clearable
        @update:model-value="showNextField($event as string | null)"
      />
    </template>

    <template v-else-if="ui.mode.value === 'protect'">
      <div v-if="security.canRedact.value" v-bind="getStyles('toolGroup')">
        <PdfButton
          icon="redactText"
          :label="labels.tool.redactText"
          :active="ui.tool.value === 'redactText'"
          @click="useTool('redactText')"
        />
        <PdfButton
          icon="redactArea"
          :label="labels.tool.redactArea"
          :active="ui.tool.value === 'redactArea'"
          @click="useTool('redactArea')"
        />
        <PdfButton
          icon="redactSearch"
          :label="labels.redactTitle"
          @click="ui.dialog.value = 'redact'"
        />
        <Button
          size="compact-sm"
          color="red"
          :disabled="security.redactions.value.length === 0"
          @click="applyRedactions"
        >
          {{ labels.applyRedactions }}
          <template v-if="security.redactions.value.length > 0">
            ({{ security.redactions.value.length }})</template
          >
        </Button>
      </div>
      <Button v-if="controller.can('redact')" size="compact-sm" variant="default" @click="sanitize">
        <template #leftSection><PdfActionIcon icon="sanitize" :size="16" /></template>
        {{ labels.sanitize }}
      </Button>
      <Button
        v-if="controller.can('protect')"
        size="compact-sm"
        variant="default"
        @click="ui.dialog.value = 'protect'"
      >
        <template #leftSection
          ><PdfActionIcon :icon="security.isProtected.value ? 'lock' : 'unlock'" :size="16"
        /></template>
        {{ labels.protectTitle }}
      </Button>
    </template>

    <template v-else-if="ui.tool.value !== 'select'">
      <PdfButton :icon="getIcon(ui.tool.value)" :label="labels.tool[ui.tool.value]" active />
      <span v-bind="getStyles('hint')">{{ labels.tool[ui.tool.value] }}</span>
      <Button size="compact-sm" variant="subtle" color="gray" @click="ui.setTool('select')">{{
        labels.done
      }}</Button>
    </template>

    <template v-else-if="compact && forms.fields.value.length && controller.can('fillForms')">
      <Button
        size="sm"
        variant="default"
        :aria-expanded="ui.panel.value === 'fields'"
        @click="ui.togglePanel('fields')"
      >
        <template #leftSection><PdfActionIcon icon="form" :size="16" /></template>
        {{ labels.fillForm }}
      </Button>
      <Button size="sm" variant="subtle" color="gray" @click="checkCompactForm">{{
        labels.checkForm
      }}</Button>
    </template>

    <span v-if="hint && !compact" v-bind="getStyles('hint')">{{ hint }}</span>
    <Button
      v-if="tools.draft.value && hint"
      size="compact-sm"
      variant="light"
      @click="tools.finishShape()"
      >{{ labels.done }}</Button
    >
    <PdfSlot v-if="slots.tools" name="tools" :payload="{ mode: ui.mode.value, controller, ui }" />
  </PdfToolStrip>
</template>
