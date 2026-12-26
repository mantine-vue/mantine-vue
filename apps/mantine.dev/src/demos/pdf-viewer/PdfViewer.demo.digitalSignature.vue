<script setup lang="ts">
import { ref } from 'vue'
import { Button, Code, Group } from '@mantine-vue/core'
import { PdfViewer, usePdfViewer, type PdfSignatureInfo } from '@mantine-vue/pdf-viewer'
import './pdf-engines'

const controller = usePdfViewer({ source: '/pdf/agreement.pdf' })
const result = ref<PdfSignatureInfo[]>([])

async function sign() {
  await controller.attempt(async () => {
    // This public test key is only for the demo.
    const file = await fetch('/pdf/test-signer.p12')
    if (!file.ok) throw new Error('Could not load the test certificate.')

    await controller.signatures.sign({
      signer: { certificate: new Uint8Array(await file.arrayBuffer()), password: 'test' },
      reason: 'I agree to the terms',
    })
    result.value = await controller.signatures.verify()
  })
}
</script>

<template>
  <Group mb="md">
    <Button
      :disabled="controller.status.value !== 'ready'"
      :loading="controller.busy.value !== null"
      @click="sign"
      >Sign with the test certificate</Button
    >
  </Group>
  <PdfViewer
    :controller="controller"
    sidebar="signatures"
    :modes="['sign']"
    style="height: 520px"
  />
  <Code v-if="result.length > 0" block mt="md">{{ result }}</Code>
</template>
