<script setup lang="ts">
import { ref } from 'vue'
import { Group, NumberInput, SegmentedControl, Switch } from '@mantine-vue/core'
import {
  PdfViewer,
  type PdfScrollMode,
  type PdfSpread,
  type PdfZoom,
} from '@mantine-vue/pdf-viewer'
import './pdf-engines'

const page = ref(1)
const zoom = ref<PdfZoom>('page-fit')
const spread = ref<PdfSpread>('double')
const scrollMode = ref<PdfScrollMode>('vertical')
const nightMode = ref(false)
</script>

<template>
  <Group mb="md" align="flex-end">
    <NumberInput v-model="page" label="Page" :min="1" :max="13" w="90" />
    <SegmentedControl v-model="spread" :data="['single', 'double', 'cover']" />
    <SegmentedControl v-model="scrollMode" :data="['vertical', 'horizontal', 'page']" />
    <Switch v-model:checked="nightMode" label="Night mode" />
  </Group>
  <PdfViewer
    v-model:page="page"
    v-model:zoom="zoom"
    v-model:spread="spread"
    v-model:scroll-mode="scrollMode"
    v-model:night-mode="nightMode"
    source="/pdf/report.pdf"
    :modes="['view']"
    style="height: 560px"
  />
</template>
