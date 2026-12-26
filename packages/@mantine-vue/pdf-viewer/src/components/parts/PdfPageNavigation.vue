<script setup lang="ts">
import { ref, watch } from 'vue'
import { TextInput } from '@mantine-vue/core'
import { usePdfContext } from '../../PdfViewer.context'
import PdfButton from './PdfButton.vue'

defineOptions({ name: 'PdfPageNavigation' })

const { controller, labels, compact, getStyles } = usePdfContext()
const { view, pageList } = controller
const value = ref(view.pageLabel.value)

// Scroll events can change the current page while a page number is being typed.
const editing = ref(false)

watch(view.pageLabel, (label) => {
  if (!editing.value) value.value = label
})

function reset() {
  editing.value = false
  value.value = view.pageLabel.value
}

function submit() {
  if (!editing.value) return
  const index = view.findPage(value.value)
  if (index !== null && index !== view.pageIndex.value) view.goTo(index)
  reset()
}
</script>

<template>
  <div v-bind="getStyles('pageNavigation')" role="group" :aria-label="labels.pageNumber">
    <PdfButton
      v-if="!compact"
      icon="chevronUp"
      :label="labels.previousPage"
      :disabled="view.pageIndex.value === 0"
      @click="view.previous()"
    />
    <TextInput
      v-model="value"
      @update:model-value="editing = true"
      size="xs"
      :aria-label="labels.pageNumber"
      :styles="{ input: { textAlign: 'center' } }"
      w="48"
      inputmode="text"
      autocomplete="off"
      @keydown.enter.prevent="submit"
      @keydown.esc.stop="reset"
      @focus="($event.target as HTMLInputElement).select()"
      @blur="submit"
    />
    <span v-bind="getStyles('pageCount')">{{ labels.ofPages(pageList.length) }}</span>
    <PdfButton
      v-if="!compact"
      icon="chevronDown"
      :label="labels.nextPage"
      :disabled="view.pageIndex.value >= pageList.length - 1"
      @click="view.next()"
    />
  </div>
</template>
