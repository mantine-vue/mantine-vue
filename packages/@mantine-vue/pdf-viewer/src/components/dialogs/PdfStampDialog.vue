<script setup lang="ts">
import { computed, ref } from 'vue'
import { Button, Checkbox, Group, Text, TextInput, UnstyledButton } from '@mantine-vue/core'
import { readImage } from '../../composables/create-files'
import { createTextMeasure } from '../../core/measure'
import { usePdfContext, type PdfStamp } from '../../PdfViewer.context'

defineOptions({ name: 'PdfStampDialog' })

const emit = defineEmits<{ close: [] }>()
const { controller, labels, getStyles, ui, config, actionContext } = usePdfContext()
const text = ref('')
const withDetails = ref(false)
const COLORS: Record<string, string> = {
  approved: '#2f9e44',
  final: '#2f9e44',
  paid: '#2f9e44',
  rejected: '#e03131',
  confidential: '#e03131',
  draft: '#e8590c',
  received: '#1971c2',
  reviewed: '#1971c2',
}

const stamps = computed<PdfStamp[]>(
  () =>
    config.value.stamps ??
    Object.entries(labels.value.stamps).map(([id, label]) => ({ id, label, color: COLORS[id] })),
)

function place(stamp: Omit<PdfStamp, 'id'>) {
  const details = withDetails.value
    ? [
        controller.user.value?.name,
        new Date().toLocaleDateString(config.value.locale, { dateStyle: 'medium' }),
      ]
        .filter(Boolean)
        .join(', ')
    : ''
  const label = details ? `${stamp.label}\n${details}` : stamp.label
  const measure = createTextMeasure({ bold: true, italic: false, fontFamily: 'sans', fontSize: 20 })
  const width =
    stamp.width ?? Math.max(90, Math.max(...label.split('\n').map((line) => measure(line))) + 28)

  emit('close')
  ui.setTool('stamp')
  ui.placement.value = {
    image: stamp.image,
    text: label,
    color: stamp.color,
    width,
    height: stamp.height ?? (details ? 56 : 36),
  }
}

const placeImage = () =>
  controller.attempt(async () => {
    const [file] = await actionContext.value.pickFile('image/*')

    if (file) {
      const { image, width, height } = await readImage(file, 1200)

      withDetails.value = false
      place({ label: file.name, image, width: 140, height: (140 * height) / width })
    }
  })
</script>

<template>
  <div v-bind="getStyles('stampGrid')">
    <UnstyledButton
      v-for="stamp in stamps"
      :key="stamp.id"
      v-bind="getStyles('stamp', { style: { '--pdf-swatch': stamp.color } })"
      :aria-label="stamp.label"
      @click="place(stamp)"
    >
      <img v-if="stamp.image" :src="stamp.image" alt="" />
      <template v-else>{{ stamp.label }}</template>
    </UnstyledButton>
  </div>
  <Checkbox v-model="withDetails" size="sm" mt="md" :label="labels.stampDetails" />
  <Text size="sm" fw="600" mt="md">{{ labels.customStamp }}</Text>
  <form @submit.prevent="text.trim() && place({ label: text.trim(), color: '#1971c2' })">
    <Group gap="xs" mt="xs" align="flex-end" wrap="nowrap">
      <TextInput v-model="text" style="flex: 1" :label="labels.stampText" dir="auto" />
      <Button type="submit" :disabled="!text.trim()">{{ labels.add }}</Button>
    </Group>
  </form>
  <Button variant="subtle" size="compact-sm" mt="sm" @click="placeImage">{{
    labels.stampImage
  }}</Button>
</template>
