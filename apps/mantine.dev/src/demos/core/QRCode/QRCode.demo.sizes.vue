<script setup lang="ts">
import { Group, QRCode } from '@mantine-vue/core'
</script>

<template>
  <Group>
    <QRCode value="https://mantine.dev" :size="100" />
    <QRCode value="https://mantine.dev" :size="160" />
    <QRCode value="https://mantine.dev" :size="240" />
  </Group>
</template>
