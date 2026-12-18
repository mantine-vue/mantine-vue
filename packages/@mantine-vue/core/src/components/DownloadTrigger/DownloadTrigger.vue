<script lang="ts">
function dispatchDownload(content: Blob | string, fileName?: string, mimeType?: string) {
  const blob = typeof content === 'string' ? new Blob([content], { type: mimeType }) : content
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName ?? (blob instanceof File ? blob.name : '')
  anchor.rel = 'noopener'
  anchor.style.display = 'none'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
</script>

<script setup lang="ts">
import { ref } from 'vue'
import { useProps } from '../../core'
import type { DownloadTriggerOwnProps, DownloadTriggerSlots } from './DownloadTrigger.types'

defineOptions({ name: 'DownloadTrigger', inheritAttrs: false })

const rawProps = withDefaults(defineProps<DownloadTriggerOwnProps>(), {
  fileName: undefined,
  mimeType: undefined,
  onDownloadComplete: undefined,
  onError: undefined,
})
defineSlots<DownloadTriggerSlots>()

const props = useProps('DownloadTrigger', null, rawProps)

const loading = ref(false)
let isResolving = false

const reportError = (error: unknown) => {
  if (!props.onError) {
    throw error
  }

  props.onError(error)
}

const downloadContent = (content: Blob | string) => {
  try {
    dispatchDownload(content, props.fileName, props.mimeType)
  } catch (error) {
    reportError(error)
    return
  }

  props.onDownloadComplete?.()
}

const download = () => {
  if (isResolving) {
    return
  }

  const data = props.data
  if (typeof data !== 'function') {
    downloadContent(data)
    return
  }

  isResolving = true
  loading.value = true
  Promise.resolve()
    .then(() => data())
    .then(downloadContent, reportError)
    .finally(() => {
      isResolving = false
      loading.value = false
    })
}
</script>

<template>
  <slot :download="download" :loading="loading" />
</template>
