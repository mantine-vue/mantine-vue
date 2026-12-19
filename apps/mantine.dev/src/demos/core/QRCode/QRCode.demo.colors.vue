<script setup lang="ts">
import { Group, QRCode } from '@mantine-vue/core'
</script>

<template>
  <Group>
    <QRCode value="https://mantine.dev" color="blue.8" bg="blue.0" />
    <QRCode value="https://mantine.dev" color="var(--mantine-color-grape-9)" />
  </Group>
</template>
