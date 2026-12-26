<script setup lang="ts">
import { computed } from 'vue'
import { DirectionProvider, MantineProvider } from '@mantine-vue/core'
import { GANTT_SCENARIOS } from './gantt-scenarios'
import { PDF_SCENARIOS } from './pdf-scenarios'
import { SCENARIOS } from './scenarios'

/** `?scenario=basic&dir=rtl&scheme=dark&height=640` */
const params = new URLSearchParams(window.location.search)
const scenario = computed(
  () => ({ ...SCENARIOS, ...GANTT_SCENARIOS, ...PDF_SCENARIOS })[params.get('scenario') ?? 'basic'],
)
const dir = params.get('dir') === 'rtl' ? 'rtl' : 'ltr'
const scheme = params.get('scheme') === 'dark' ? 'dark' : 'light'

// White text on the default shade of blue is below the contrast that WCAG AA asks for.
const theme = { primaryShade: 8 } as const

document.documentElement.dir = dir
</script>

<template>
  <DirectionProvider :initial-direction="dir" :detect-direction="false">
    <MantineProvider :theme="theme" :force-color-scheme="scheme">
      <main style="box-sizing: border-box; height: 100vh; padding: 16px">
        <component :is="scenario" />
      </main>
    </MantineProvider>
  </DirectionProvider>
</template>
