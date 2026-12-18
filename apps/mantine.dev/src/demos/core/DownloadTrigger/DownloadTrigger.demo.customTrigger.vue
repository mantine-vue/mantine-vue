<script setup lang="ts">
import { PhDownloadSimple } from '@phosphor-icons/vue'
import { ActionIcon, DownloadTrigger } from '@mantine-vue/core'

const csv = `name,role
Alice,Engineer
Bob,Designer`
</script>

<template>
  <DownloadTrigger v-slot="{ download }" :data="csv" file-name="report.csv" mime-type="text/csv">
    <ActionIcon variant="light" size="lg" aria-label="Download CSV" @click="download">
      <PhDownloadSimple :size="20" />
    </ActionIcon>
  </DownloadTrigger>
</template>
