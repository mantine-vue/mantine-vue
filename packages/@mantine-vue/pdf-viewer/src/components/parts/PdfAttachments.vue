<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import { Button, UnstyledButton } from '@mantine-vue/core'
import { downloadBlob } from '../../composables/create-output'
import { usePdfContext } from '../../PdfViewer.context'
import PdfActionIcon from './PdfActionIcon.vue'
import PdfButton from './PdfButton.vue'

defineOptions({ name: 'PdfAttachments' })

const { controller, labels, getStyles, actionContext, config } = usePdfContext()
const { content } = controller
const editable = computed(() => controller.can('editContent'))

onMounted(() => controller.attempt(content.loadAttachments))
watch(controller.core.file, () => controller.attempt(content.loadAttachments))

const formatSize = (bytes?: number) =>
  bytes === undefined
    ? ''
    : new Intl.NumberFormat(config.value.locale, {
        style: 'unit',
        unit: bytes < 1e6 ? 'kilobyte' : 'megabyte',
        maximumFractionDigits: 1,
      }).format(bytes / (bytes < 1e6 ? 1e3 : 1e6))

const download = (name: string) =>
  controller.attempt(async () => {
    controller.core.assertCan('download')

    const data = await content.getAttachment(name)

    if (data) {
      // The browser saves the file in any case. It never opens what a document contains.
      downloadBlob(new Blob([data as BlobPart], { type: 'application/octet-stream' }), name)
    }
  })

const add = () =>
  controller.attempt(async () => {
    for (const file of await actionContext.value.pickFile('', true)) {
      await content.addAttachment(file)
    }
  })
</script>

<template>
  <div v-bind="getStyles('panelBody')">
    <p v-if="content.attachments.value.length === 0" v-bind="getStyles('empty')">
      {{ labels.noAttachments }}
    </p>
    <div v-for="item in content.attachments.value" :key="item.name" v-bind="getStyles('listItem')">
      <PdfActionIcon icon="attachment" :size="16" />
      <UnstyledButton
        v-bind="getStyles('listText')"
        :aria-label="labels.downloadAttachment(item.name)"
        :disabled="!controller.can('download')"
        @click="download(item.name)"
      >
        <span dir="auto">{{ item.name }}</span>
        <small>{{ item.description || formatSize(item.size) }}</small>
      </UnstyledButton>
      <PdfButton
        v-if="editable"
        icon="trash"
        :label="`${labels.delete}: ${item.name}`"
        :size="28"
        @click="controller.attempt(() => content.removeAttachment(item.name))"
      />
    </div>
    <Button v-if="editable" variant="subtle" size="compact-sm" mt="xs" @click="add">
      <template #leftSection><PdfActionIcon icon="plus" :size="14" /></template>
      {{ labels.addAttachment }}
    </Button>
  </div>
</template>
