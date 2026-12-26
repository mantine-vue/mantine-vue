<script setup lang="ts">
import { computed, ref } from 'vue'
import { Button, Checkbox, Group, Radio, Stack, TextInput } from '@mantine-vue/core'
import { parsePageRange } from '../../core/pages'
import { usePdfContext } from '../../PdfViewer.context'

defineOptions({ name: 'PdfPrintDialog' })

const emit = defineEmits<{ close: [] }>()
const { controller, labels } = usePdfContext()
const pages = ref('all')
const range = ref('')
const annotations = ref(true)
const count = computed(() => controller.pageList.value.length)
const isValid = computed(
  () => pages.value !== 'range' || !!parsePageRange(range.value, count.value)?.length,
)

function print() {
  if (!isValid.value) {
    return
  }

  emit('close')
  void controller.attempt(() =>
    controller.output.print({
      range:
        pages.value === 'all'
          ? undefined
          : pages.value === 'current'
            ? String(controller.view.pageIndex.value + 1)
            : range.value,
      annotations: annotations.value,
    }),
  )
}
</script>

<template>
  <form @submit.prevent="print">
    <Radio.Group v-model="pages" :label="labels.printPages">
      <Stack gap="xs" mt="xs">
        <Radio value="all" :label="labels.printAll" />
        <Radio value="current" :label="labels.printCurrent" />
        <Radio value="range" :label="labels.printRange" />
      </Stack>
    </Radio.Group>
    <TextInput
      v-if="pages === 'range'"
      v-model="range"
      mt="xs"
      placeholder="1-3, 5"
      :aria-label="labels.printRange"
      :error="range && !isValid ? labels.invalidRange : undefined"
    />
    <Checkbox v-model="annotations" mt="md" :label="labels.printAnnotations" />
    <Group justify="flex-end" mt="lg" gap="xs">
      <Button variant="default" @click="emit('close')">{{ labels.cancel }}</Button>
      <Button type="submit" :disabled="!isValid">{{ labels.print }}</Button>
    </Group>
  </form>
</template>
