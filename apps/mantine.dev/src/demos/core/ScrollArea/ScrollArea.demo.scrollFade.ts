import { defineComponent, h } from 'vue'
import { ScrollArea } from '@mantine-vue/core'
import type { MantineDemo } from '@/demo'
import { content } from './ScrollArea.demo.usage'

const code = `
<script setup lang="ts">
import { ScrollArea } from '@mantine-vue/core'
</script>

<template>
  <ScrollArea :h="250" :w="400" scroll-fade>
    <!-- ... content -->
  </ScrollArea>
</template>
`

const Demo = defineComponent({
  name: 'ScrollAreaScrollFadeDemo',
  setup() {
    return () => h(ScrollArea, { h: 250, w: 400, scrollFade: true }, () => content)
  },
})

export const scrollFade: MantineDemo = { type: 'code', component: Demo, code, centered: true }
