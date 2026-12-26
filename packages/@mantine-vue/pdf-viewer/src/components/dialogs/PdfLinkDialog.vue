<script setup lang="ts">
import { computed, ref } from 'vue'
import { Button, Group, NumberInput, SegmentedControl, TextInput } from '@mantine-vue/core'
import { getSafeUrl } from '../../core/utils'
import { usePdfContext } from '../../PdfViewer.context'

defineOptions({ name: 'PdfLinkDialog' })

const emit = defineEmits<{ close: [] }>()
const { controller, labels, ui } = usePdfContext()
const kind = ref('url')
const url = ref('')
const page = ref<number | string>(1)
const address = computed(() => {
  const value = url.value.trim()

  return (
    getSafeUrl(value) ?? (/^[\w-]+(\.[\w-]+)+/.test(value) ? getSafeUrl(`https://${value}`) : null)
  )
})
const target = computed(() => controller.pageList.value[Number(page.value) - 1])
const isValid = computed(() => (kind.value === 'url' ? !!address.value : !!target.value))

function submit() {
  const { value: area } = ui.area

  if (area && isValid.value) {
    void controller.attempt(() =>
      controller.annotations.add({
        type: 'link',
        pageId: area.pageId,
        rect: area.rect,
        link:
          kind.value === 'url'
            ? { type: 'url', url: address.value! }
            : { type: 'page', pageId: target.value!.id },
      }),
    )
    ui.finishTool()
    emit('close')
  }
}
</script>

<template>
  <form @submit.prevent="submit">
    <SegmentedControl
      v-model="kind"
      :data="[
        { value: 'url', label: labels.linkUrl },
        { value: 'page', label: labels.linkPage },
      ]"
      :aria-label="labels.linkType"
      full-width
      mb="md"
    />
    <TextInput
      v-if="kind === 'url'"
      v-model="url"
      :label="labels.linkUrl"
      placeholder="https://"
      dir="ltr"
      data-autofocus
      :error="url && !address ? labels.invalidLink : undefined"
    />
    <NumberInput
      v-else
      v-model="page"
      :label="labels.linkPage"
      :min="1"
      :max="controller.pageList.value.length"
    />
    <Group justify="flex-end" mt="lg" gap="xs">
      <Button variant="default" @click="emit('close')">{{ labels.cancel }}</Button>
      <Button type="submit" :disabled="!isValid">{{ labels.add }}</Button>
    </Group>
  </form>
</template>
