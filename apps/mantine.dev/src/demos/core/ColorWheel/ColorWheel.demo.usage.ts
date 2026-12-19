import { defineComponent, h } from 'vue'
import { ColorWheel } from '@mantine-vue/core'
import type { MantineDemo } from '@/demo'

const code = `
<script setup lang="ts">
import { ColorWheel } from '@mantine-vue/core'
</script>

<template>
  <ColorWheel aria-label="Color wheel"{{props}} />
</template>
`

const Wrapper = defineComponent({
  name: 'ColorWheelUsageDemo',
  inheritAttrs: false,
  setup(_props, { attrs }) {
    return () => h(ColorWheel, { 'aria-label': 'Color wheel', ...attrs })
  },
})

export const usage: MantineDemo = {
  type: 'configurator',
  component: Wrapper,
  code,
  centered: true,
  controls: [
    { type: 'number', prop: 'size', initialValue: 180, libraryValue: 180, min: 100, max: 250 },
    { type: 'number', prop: 'thickness', initialValue: 24, libraryValue: 24, min: 4, max: 40 },
    { type: 'number', prop: 'thumbSize', initialValue: 20, libraryValue: '__', min: 4, max: 30 },
    { type: 'number', prop: 'saturation', initialValue: 100, libraryValue: 100, min: 0, max: 100 },
    { type: 'number', prop: 'lightness', initialValue: 50, libraryValue: 50, min: 0, max: 100 },
    { type: 'boolean', prop: 'withThumbIndicator', initialValue: true, libraryValue: true },
  ],
}
