<script setup lang="ts">
import { computed } from 'vue'
import { Button, Group, Paper, Stack, Text, TextInput } from '@mantine-vue/core'
import { PdfPage, usePdfViewer } from '@mantine-vue/pdf-viewer'
import './pdf-engines'

const controller = usePdfViewer({ source: '/pdf/agreement.pdf' })
const { forms, output, status } = controller

const fields = computed(() =>
  forms.ordered.value.filter((field) => field.type === 'text' && forms.isVisible(field)),
)
</script>

<template>
  <Group align="flex-start" wrap="nowrap">
    <Stack flex="1">
      <TextInput
        v-for="field in fields"
        :key="field.id"
        :label="field.label ?? field.name"
        :required="field.required"
        :model-value="String(forms.values.value[field.name] ?? '')"
        @update:model-value="forms.setValue(field.name, $event)"
      />
      <Button
        :disabled="status !== 'ready' || !forms.isLoaded.value"
        @click="output.download({ flattenForms: true })"
      >
        Download the filled document
      </Button>
      <Text size="xs" c="dimmed"
        >The preview shows the original PDF. Download a copy to see your changes.</Text
      >
    </Stack>
    <Paper withBorder><PdfPage :controller="controller" :width="300" /></Paper>
  </Group>
</template>
