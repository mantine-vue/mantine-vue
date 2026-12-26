<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { Text, UnstyledButton } from '@mantine-vue/core'
import type { PdfIconName } from '../../icons/icon-paths'
import type { PdfFieldType } from '../../types'
import { usePdfContext } from '../../PdfViewer.context'
import PdfActionIcon from './PdfActionIcon.vue'
import PdfButton from './PdfButton.vue'

defineOptions({ name: 'PdfFieldList' })

const { controller, labels, getStyles, ui } = usePdfContext()
const { forms } = controller
const root = ref<HTMLElement | null>(null)
const dragged = ref<string | null>(null)
const target = ref<string | null>(null)
const canOrder = computed(() => controller.can('designForms'))

const ICONS: Record<PdfFieldType, PdfIconName> = {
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

onMounted(() => controller.attempt(forms.load))

function show(id: string, name: string) {
  forms.select(id)
  ui.showField(name)
}

function setOrder(ids: string[]) {
  void controller.attempt(() => forms.setTabOrder(ids))
}

async function move(index: number, step: 1 | -1) {
  const ids = forms.ordered.value.map(({ id }) => id)
  const [id] = ids.splice(index, 1) as [string]

  ids.splice(index + step, 0, id)
  setOrder(ids)
  await nextTick()

  // The button moves along, so that it can be pressed again.
  const buttons = root.value?.querySelectorAll<HTMLButtonElement>(
    `[data-field-id="${CSS.escape(id)}"] button`,
  )
  const button = buttons?.[step === -1 ? 1 : 2]

  if (button && !button.disabled) {
    button.focus()
  }
}

function drop(id: string) {
  const from = dragged.value

  dragged.value = null
  target.value = null

  if (from && from !== id) {
    const ids = forms.ordered.value.map((field) => field.id)
    const position = ids.indexOf(id)
    const isDown = ids.indexOf(from) < position
    const rest = ids.filter((item) => item !== from)

    rest.splice(rest.indexOf(id) + (isDown ? 1 : 0), 0, from)
    setOrder(rest)
  }
}
</script>

<template>
  <div ref="root" v-bind="getStyles('panelBody')">
    <p v-if="forms.ordered.value.length === 0" v-bind="getStyles('empty')">{{ labels.noFields }}</p>
    <Text v-else-if="canOrder" size="xs" mb="xs">{{ labels.tabOrder }}</Text>
    <div
      v-for="(field, index) in forms.ordered.value"
      :key="field.id"
      v-bind="getStyles('listItem')"
      :draggable="canOrder"
      :data-field-id="field.id"
      :data-active="forms.selection.value.has(field.id) || undefined"
      :data-target="target === field.id || undefined"
      @dragstart="($event.dataTransfer?.setData('text/plain', field.name), (dragged = field.id))"
      @dragover.prevent="target = field.id"
      @dragend="((dragged = null), (target = null))"
      @drop.prevent.stop="drop(field.id)"
    >
      <PdfActionIcon :icon="ICONS[field.type]" :size="16" />
      <UnstyledButton v-bind="getStyles('listText')" @click="show(field.id, field.name)">
        <span dir="auto">{{ field.name }}{{ field.required ? ' *' : '' }}</span>
        <small>{{ field.signer || labels.fieldTypes[field.type] }}</small>
      </UnstyledButton>
      <template v-if="canOrder">
        <PdfButton
          icon="chevronUp"
          :label="`${labels.moveUp}: ${field.name}`"
          :size="26"
          :disabled="index === 0"
          @click="move(index, -1)"
        />
        <PdfButton
          icon="chevronDown"
          :label="`${labels.moveDown}: ${field.name}`"
          :size="26"
          :disabled="index === forms.ordered.value.length - 1"
          @click="move(index, 1)"
        />
      </template>
    </div>
  </div>
</template>
