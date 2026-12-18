<script setup lang="ts">
import { QRCode } from '@mantine-vue/core'
</script>

<template>
  <QRCode value="https://mantine.dev" :size="240" error-correction-level="H">
    <template #logo>
      <svg viewBox="0 0 36 36" width="100%" height="100%" aria-hidden="true">
        <rect x="1" y="1" width="34" height="34" rx="10" fill="var(--mantine-color-blue-6)" />
        <path
          d="M9.75 24.25V12.25L18 19.8L26.25 12.25V24.25"
          fill="none"
          stroke="white"
          stroke-width="3.25"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </template>
  </QRCode>
</template>
