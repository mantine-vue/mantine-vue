<script setup lang="ts">
import { Button, DownloadTrigger } from '@mantine-vue/core'

const csv = `name,role
Alice,Engineer
Bob,Designer`
</script>

<template>
  <DownloadTrigger v-slot="{ download }" :data="csv" file-name="report.csv" mime-type="text/csv">
    <Button @click="download">Export CSV</Button>
  </DownloadTrigger>
</template>
