<script setup lang="ts">
import { ref } from 'vue'
import { Button, Group, Image } from '@mantine-vue/core'
import { PdfSignaturePad, type PdfSignatureImage } from '@mantine-vue/pdf-viewer'

const pad = ref<InstanceType<typeof PdfSignaturePad>>()
const signature = ref<PdfSignatureImage | null>(null)
</script>

<template>
  <PdfSignaturePad ref="pad" @change="signature = $event" />
  <Group mt="sm">
    <Button variant="default" size="xs" @click="pad?.clear()">Clear</Button>
    <Image
      v-if="signature"
      :src="signature.image"
      alt="Your signature"
      h="40"
      w="auto"
      fit="contain"
    />
  </Group>
</template>
