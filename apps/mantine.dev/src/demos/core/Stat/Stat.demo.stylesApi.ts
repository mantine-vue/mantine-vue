import { defineComponent, h } from 'vue'
import { StatStylesApi } from '@docs/styles-api'
import { Stat } from '@mantine-vue/core'
import type { MantineDemo } from '@/demo'

const code = `
<script setup lang="ts">
import { Stat } from '@mantine-vue/core'
</script>

<template>
  <Stat
    label="Active users"
    :value="92410"
    thousand-separator
    prefix="$"
    :diff="12.4"
    {{props}}
  />
</template>
`

const Wrapper = defineComponent({
  name: 'StatStylesApiDemo',
  inheritAttrs: false,
  setup(_props, { attrs }) {
    return () =>
      h(Stat, {
        label: 'Active users',
        value: 92410,
        thousandSeparator: true,
        prefix: '$',
        diff: 12.4,
        ...attrs,
      })
  },
})

export const stylesApi: MantineDemo = {
  type: 'styles-api',
  data: StatStylesApi,
  component: Wrapper,
  code,
  centered: true,
  maxWidth: 260,
}
