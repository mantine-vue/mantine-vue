import { defineComponent, h } from 'vue'
import { Stat } from '@mantine-vue/core'
import type { MantineDemo } from '@/demo'

const code = `
<script setup lang="ts">
import { Stat } from '@mantine-vue/core'
</script>

<template>
  <Stat label="Active users" :value="92410" thousand-separator{{props}} />
</template>
`

const Wrapper = defineComponent({
  name: 'StatUsageDemo',
  inheritAttrs: false,
  setup(_props, { attrs }) {
    return () => h(Stat, { label: 'Active users', value: 92410, thousandSeparator: true, ...attrs })
  },
})

export const usage: MantineDemo = {
  type: 'configurator',
  component: Wrapper,
  code,
  centered: true,
  maxWidth: 260,
  controls: [
    { prop: 'size', type: 'size', libraryValue: 'md', initialValue: 'md' },
    { prop: 'diff', type: 'number', initialValue: 12.4, libraryValue: '__', min: -100, max: 100 },
    { prop: 'withDiffIcon', type: 'boolean', initialValue: true, libraryValue: true },
    { prop: 'animate', type: 'boolean', initialValue: false, libraryValue: false },
    { prop: 'loading', type: 'boolean', initialValue: false, libraryValue: false },
  ],
}
