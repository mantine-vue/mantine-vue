<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { Button, Group, MultiSelect, Progress } from '@mantine-vue/core'
import { usePdfContext } from '../../PdfViewer.context'

defineOptions({ name: 'PdfRecognizeDialog' })

const emit = defineEmits<{ close: [] }>()
const { controller, labels, ui, config } = usePdfContext()
const languages = ref([config.value.languages[0]?.value ?? 'eng'])
const share = ref<number | null>(null)
const abort = new AbortController()

onBeforeUnmount(() => abort.abort())

async function recognize() {
  share.value = 0

  const count = await controller.attempt(() =>
    controller.content.recognizeText({
      languages: languages.value,
      signal: abort.signal,
      onProgress: (value) => {
        share.value = value
      },
    }),
  )

  share.value = null

  if (count !== undefined && !abort.signal.aborted) {
    ui.notify(labels.value.recognizeDone(count), 'success')
    emit('close')
  }
}
</script>

<template>
  <form @submit.prevent="recognize">
    <MultiSelect
      v-model="languages"
      :label="labels.recognizeLanguage"
      :data="config.languages"
      :disabled="share !== null"
    />
    <Progress
      v-if="share !== null"
      :value="share * 100"
      mt="md"
      :aria-label="labels.recognizeText"
    />
    <Group justify="flex-end" mt="lg" gap="xs">
      <Button variant="default" @click="emit('close')">{{ labels.cancel }}</Button>
      <Button type="submit" :loading="share !== null" :disabled="languages.length === 0">
        {{ labels.recognizeText }}
      </Button>
    </Group>
  </form>
</template>
