<script setup lang="ts">
import { computed, ref } from 'vue'
import { Button, Group, NumberInput } from '@mantine-vue/core'
import { downloadBlob, toPdfBlob } from '../../composables/create-output'
import { usePdfContext } from '../../PdfViewer.context'

defineOptions({ name: 'PdfSplitDialog' })

const emit = defineEmits<{ close: [] }>()
const { controller, labels } = usePdfContext()
const every = ref<number | string>(1)
const isBusy = ref(false)
const isValid = computed(() => Number(every.value) >= 1)

async function split() {
  isBusy.value = true

  const base = controller.name.value.replace(/\.pdf$/i, '')

  await controller.attempt(async () => {
    const parts = await controller.pages.split({ every: Math.floor(Number(every.value)) })

    parts.forEach(({ data, pages }) => {
      const range =
        pages.length > 1 ? `${pages[0]! + 1}-${pages.at(-1)! + 1}` : String(pages[0]! + 1)

      downloadBlob(toPdfBlob(data), `${base}-${range}.pdf`)
    })
  })
  isBusy.value = false
  emit('close')
}
</script>

<template>
  <form @submit.prevent="split">
    <NumberInput
      v-model="every"
      :label="labels.splitEvery"
      :min="1"
      :max="controller.pageList.value.length"
      :allow-decimal="false"
    />
    <Group justify="flex-end" mt="lg" gap="xs">
      <Button variant="default" @click="emit('close')">{{ labels.cancel }}</Button>
      <Button type="submit" :loading="isBusy" :disabled="!isValid">{{ labels.download }}</Button>
    </Group>
  </form>
</template>
