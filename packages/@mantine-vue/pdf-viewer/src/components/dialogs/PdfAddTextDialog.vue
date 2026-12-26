<script setup lang="ts">
import { ref } from 'vue'
import { Button, Group, NumberInput, Select, Textarea } from '@mantine-vue/core'
import { usePdfContext } from '../../PdfViewer.context'
import PdfColorPopover from '../parts/PdfColorPopover.vue'

defineOptions({ name: 'PdfAddTextDialog' })

const emit = defineEmits<{ close: [] }>()
const { controller, labels, ui, getStyles } = usePdfContext()
const text = ref('')
const color = ref('#000000')
const fontSize = ref<number | string>(12)
const fontFamily = ref<'sans' | 'serif' | 'mono'>('sans')

function submit() {
  const { value: area } = ui.area

  if (!area || !text.value.trim()) {
    return
  }

  emit('close')
  void controller.attempt(() =>
    controller.content.edit([
      {
        type: 'addText',
        pageId: area.pageId,
        text: text.value,
        at: { x: area.rect.x, y: area.rect.y },
        fontSize: Math.max(1, Number(fontSize.value) || 12),
        color: color.value,
        fontFamily: fontFamily.value,
      },
    ]),
  )
  ui.finishTool()
}
</script>

<template>
  <form @submit.prevent="submit">
    <Textarea
      v-model="text"
      :label="labels.contentText"
      autosize
      :min-rows="2"
      :max-rows="8"
      dir="auto"
      data-autofocus
    />
    <Group gap="xs" mt="sm" grow align="flex-end">
      <Select
        v-model="fontFamily"
        :label="labels.fontFamily"
        :data="Object.entries(labels.fontFamilies).map(([value, label]) => ({ value, label }))"
        :allow-deselect="false"
      />
      <NumberInput v-model="fontSize" :label="labels.fontSize" :min="1" :max="400" />
    </Group>
    <div v-bind="getStyles('propertyRow')">
      <span>{{ labels.color }}</span>
      <PdfColorPopover
        :label="labels.color"
        :model-value="color"
        @update:model-value="color = $event ?? color"
      />
    </div>
    <Group justify="flex-end" mt="lg" gap="xs">
      <Button variant="default" @click="emit('close')">{{ labels.cancel }}</Button>
      <Button type="submit" :disabled="!text.trim()">{{ labels.add }}</Button>
    </Group>
  </form>
</template>
