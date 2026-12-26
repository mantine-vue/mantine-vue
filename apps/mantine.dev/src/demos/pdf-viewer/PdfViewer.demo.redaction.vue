<script setup lang="ts">
import { Button, Group } from '@mantine-vue/core'
import { PdfViewer, usePdfViewer } from '@mantine-vue/pdf-viewer'
import { contentEngine } from './pdf-engines'

const controller = usePdfViewer({ source: '/pdf/record.pdf', contentEngine })

const mark = () =>
  controller.attempt(async () => {
    const matches = await controller.security.findSensitive({ kinds: ['email', 'ssn', 'phone'] })

    await controller.security.markMatches(matches)
  })

// Removes the text and the pixels from the file. This cannot be undone.
const apply = () => controller.attempt(() => controller.security.applyRedactions())
</script>

<template>
  <Group mb="md">
    <Button
      :disabled="controller.status.value !== 'ready' || !!controller.busy.value"
      variant="default"
      @click="mark"
      >Find personal data</Button
    >
    <Button
      color="red"
      :disabled="!!controller.busy.value || controller.security.redactions.value.length === 0"
      @click="apply"
    >
      Remove {{ controller.security.redactions.value.length }} marked areas
    </Button>
  </Group>
  <PdfViewer
    :controller="controller"
    :modes="['protect', 'view']"
    mode="protect"
    style="height: 600px"
  />
</template>
