<script setup lang="ts">
import { computed, ref } from 'vue'
import { Button, Menu, Slider, TextInput } from '@mantine-vue/core'
import { downloadBlob, toPdfBlob } from '../../composables/create-output'
import { usePdfContext } from '../../PdfViewer.context'
import PdfActionIcon from './PdfActionIcon.vue'
import PdfButton from './PdfButton.vue'
import PdfToolStrip from './PdfToolStrip.vue'
import PdfPageList from './PdfPageList.vue'

defineOptions({ name: 'PdfOrganizer' })

const { controller, labels, getStyles, ui, actionContext, compact } = usePdfContext()
const { pages, pageList, view } = controller
const size = ref(compact.value ? 110 : 160)
const label = ref('')

const selection = computed(() => pages.selection.value)
const canChange = computed(() => controller.can('organizePages'))
const canExport = computed(() => controller.can('export'))

/** New pages are added after the selected ones, or at the end. */
const insertAt = computed(() => {
  const last = pageList.value.reduce(
    (result, page, index) => (selection.value.has(page.id) ? index : result),
    -1,
  )

  return last === -1 ? pageList.value.length : last + 1
})

const getBaseName = () => controller.name.value.replace(/\.pdf$/i, '')

const insertFile = () =>
  controller.attempt(async () => {
    const files = await actionContext.value.pickFile('application/pdf,.pdf,image/*', true)
    let at = insertAt.value

    for (const file of files) {
      const before = pageList.value.length

      if (file.type.startsWith('image/')) {
        await pages.insertImages([file], { at })
      } else {
        await pages.insertFrom(file, { at })
      }

      at += pageList.value.length - before
    }
  })

const extract = () =>
  controller.attempt(async () => {
    downloadBlob(toPdfBlob(await pages.extract(selection.value)), `${getBaseName()}-pages.pdf`)
  })

function rename() {
  void controller.attempt(() => pages.setLabel(selection.value, label.value.trim() || null))
  label.value = ''
}

function goToCrop() {
  const index = pageList.value.findIndex(({ id }) => selection.value.has(id))

  view.pageIndex.value = Math.max(0, index)
  ui.setMode('edit')
  ui.setTool('crop')

  const page = pageList.value[Math.max(0, index)]!

  ui.crop.value = { pageId: page.id, rect: ui.getPageRect(page.id)! }
}
</script>

<template>
  <div v-bind="getStyles('organizer')">
    <PdfToolStrip :label="labels.organize">
      <template v-if="canChange">
        <div v-bind="getStyles('toolGroup')">
          <PdfButton
            icon="rotateLeft"
            :label="labels.rotateLeft"
            :disabled="selection.size === 0"
            @click="controller.attempt(() => pages.rotate(selection, -90))"
          />
          <PdfButton
            icon="rotateRight"
            :label="labels.rotateRight"
            :disabled="selection.size === 0"
            @click="controller.attempt(() => pages.rotate(selection, 90))"
          />
          <PdfButton
            icon="copy"
            :label="labels.duplicatePages"
            :disabled="selection.size === 0"
            @click="controller.attempt(() => pages.duplicate(selection))"
          />
          <PdfButton
            icon="trash"
            color="red"
            :label="labels.deletePages"
            :disabled="selection.size === 0 || selection.size === pageList.length"
            @click="controller.attempt(() => pages.remove(selection))"
          />
        </div>
        <div v-bind="getStyles('toolGroup')">
          <PdfButton
            icon="blankPage"
            :label="labels.insertBlank"
            @click="controller.attempt(() => pages.insertBlank({ at: insertAt }))"
          />
          <PdfButton icon="insertFile" :label="labels.insertFile" @click="insertFile" />
          <PdfButton
            icon="crop"
            :label="labels.cropPages"
            :disabled="selection.size !== 1"
            @click="goToCrop"
          />
          <PdfButton
            v-if="controller.can('editContent')"
            icon="design"
            :label="labels.designTitle"
            @click="ui.dialog.value = 'design'"
          />
        </div>
      </template>
      <div v-if="canExport" v-bind="getStyles('toolGroup')">
        <PdfButton
          icon="extract"
          :label="labels.extractPages"
          :disabled="selection.size === 0"
          @click="extract"
        />
        <PdfButton
          icon="split"
          :label="labels.splitDocument"
          :disabled="pageList.length < 2"
          @click="ui.dialog.value = 'split'"
        />
      </div>
      <Menu v-if="canChange" position="bottom" shadow="md" :disabled="selection.size === 0">
        <Menu.Target>
          <Button size="compact-sm" variant="default" :disabled="selection.size === 0">{{
            labels.renamePage
          }}</Button>
        </Menu.Target>
        <Menu.Dropdown p="xs">
          <TextInput
            v-model="label"
            size="xs"
            :label="labels.renamePage"
            data-autofocus
            @keydown.enter.prevent="rename"
            @keydown.stop
          />
          <Button size="compact-xs" mt="xs" @click="rename">{{ labels.apply }}</Button>
        </Menu.Dropdown>
      </Menu>
      <Button
        size="compact-sm"
        variant="subtle"
        color="gray"
        @click="
          pages.select(selection.size === pageList.length ? null : pageList.map(({ id }) => id))
        "
      >
        {{ selection.size === pageList.length ? labels.clearSelection : labels.selectAll }}
      </Button>
      <span v-if="selection.size > 0" v-bind="getStyles('hint')">{{
        labels.selectedCount(selection.size)
      }}</span>
      <div v-if="!compact" v-bind="getStyles('sizeSlider')">
        <PdfActionIcon icon="zoomOut" :size="14" />
        <Slider
          v-model="size"
          :min="90"
          :max="320"
          size="xs"
          :label="null"
          :thumb-label="labels.zoom"
          style="width: 90px"
        />
        <PdfActionIcon icon="zoomIn" :size="14" />
      </div>
    </PdfToolStrip>
    <PdfPageList organize :width="size" />
    <p v-if="canChange && !compact" v-bind="getStyles('organizerHint')">
      {{ labels.organizeHint }}
    </p>
  </div>
</template>
