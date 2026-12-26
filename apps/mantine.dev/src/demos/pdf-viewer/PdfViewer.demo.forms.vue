<script setup lang="ts">
import { ref } from 'vue'
import { Button, Code } from '@mantine-vue/core'
import { PdfViewer, usePdfViewer } from '@mantine-vue/pdf-viewer'
import './pdf-engines'

const controller = usePdfViewer({ source: '/pdf/agreement.pdf' })
const problems = ref<string[]>([])

function fill() {
  controller.forms.setValues({
    client: 'Contoso Ltd.',
    email: 'office@contoso.example',
    users: '40',
  })
}

const check = () => {
  problems.value = controller.forms.validate()
}
</script>

<template>
  <Button.Group mb="md">
    <Button :disabled="!controller.forms.isLoaded.value" variant="default" @click="fill"
      >Fill sample values</Button
    >
    <Button :disabled="!controller.forms.isLoaded.value" variant="default" @click="check"
      >Validate</Button
    >
  </Button.Group>
  <PdfViewer :controller="controller" :modes="['view']" style="height: 560px" />
  <Code block mt="md">{{
    problems.length > 0 ? `Not valid: ${problems.join(', ')}` : controller.forms.values.value
  }}</Code>
</template>
