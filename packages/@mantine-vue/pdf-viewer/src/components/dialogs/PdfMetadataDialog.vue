<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { Button, Group, TagsInput, TextInput } from '@mantine-vue/core'
import { usePdfContext } from '../../PdfViewer.context'

defineOptions({ name: 'PdfMetadataDialog' })

const emit = defineEmits<{ close: [] }>()
const { controller, labels, getStyles, config } = usePdfContext()
const { content, view } = controller
const values = reactive({ title: '', author: '', subject: '', keywords: [] as string[] })
const technical = ref<{ version?: string; fileSize?: number }>({})
const editable = computed(() => controller.can('metadata'))

onMounted(async () => {
  await controller.attempt(content.loadMetadata)

  const { title, author, subject, keywords } = content.metadata.value

  Object.assign(values, {
    title: title ?? '',
    author: author ?? '',
    subject: subject ?? '',
    keywords: keywords ?? [],
  })

  technical.value =
    (await controller.core.file.value?.document.getMetadata().catch(() => ({}))) ?? {}
})

const formatDate = (value?: string) =>
  value
    ? new Date(value).toLocaleString(config.value.locale, {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : undefined

const details = computed(() => {
  const { creator, producer, createdAt, modifiedAt } = content.metadata.value
  const box = controller.core.geometries.value[view.pageIndex.value]
  const number = new Intl.NumberFormat(config.value.locale, { maximumFractionDigits: 0 })
  const toMillimeters = (points: number) => number.format((points / 72) * 25.4)

  return Object.entries({
    creator,
    producer,
    createdAt: formatDate(createdAt),
    modifiedAt: formatDate(modifiedAt),
    version: technical.value.version,
    fileSize:
      technical.value.fileSize === undefined
        ? undefined
        : `${number.format(technical.value.fileSize / 1000)} kB`,
    pageCount: number.format(controller.pageList.value.length),
    pageSize: box ? `${toMillimeters(box.width)} × ${toMillimeters(box.height)} mm` : undefined,
  }).flatMap(([key, value]) =>
    value ? [{ label: labels.value.metadataFields[key as 'creator'], value }] : [],
  )
})

function save() {
  void controller.attempt(() =>
    content.setMetadata({
      title: values.title || undefined,
      author: values.author || undefined,
      subject: values.subject || undefined,
      keywords: values.keywords.length > 0 ? [...values.keywords] : undefined,
    }),
  )
  emit('close')
}
</script>

<template>
  <form @submit.prevent="save">
    <TextInput
      v-model="values.title"
      :label="labels.metadataFields.title"
      :read-only="!editable"
      dir="auto"
    />
    <TextInput
      v-model="values.author"
      mt="sm"
      :label="labels.metadataFields.author"
      :read-only="!editable"
      dir="auto"
    />
    <TextInput
      v-model="values.subject"
      mt="sm"
      :label="labels.metadataFields.subject"
      :read-only="!editable"
      dir="auto"
    />
    <TagsInput
      v-model="values.keywords"
      mt="sm"
      :label="labels.metadataFields.keywords"
      :read-only="!editable"
    />
    <dl v-bind="getStyles('details')">
      <template v-for="item in details" :key="item.label">
        <dt>{{ item.label }}</dt>
        <dd dir="auto">{{ item.value }}</dd>
      </template>
    </dl>
    <Group justify="flex-end" mt="lg" gap="xs">
      <Button variant="default" @click="emit('close')">{{
        editable ? labels.cancel : labels.close
      }}</Button>
      <Button v-if="editable" type="submit">{{ labels.save }}</Button>
    </Group>
  </form>
</template>
