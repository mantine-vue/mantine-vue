import { defineComponent, h } from 'vue'
import { Persona } from '@mantine-vue/core'
import type { MantineDemo } from '@/demo'

const IMAGE =
  'https://raw.githubusercontent.com/mantinedev/mantine/master/.demo/avatars/avatar-1.png'

const code = `
<script setup lang="ts">
import { Persona } from '@mantine-vue/core'
</script>

<template>
  <Persona
    name="Vitaly Rtishchev"
    secondary-text="Creator of Mantine"
    tertiary-text="Local time 4:32 PM"
    :avatar="{ src: '${IMAGE}' }"
    {{props}}
  />
</template>
`

const Wrapper = defineComponent({
  name: 'PersonaUsageDemo',
  inheritAttrs: false,
  setup(_props, { attrs }) {
    return () =>
      h(Persona, {
        name: 'Vitaly Rtishchev',
        secondaryText: 'Creator of Mantine',
        tertiaryText: 'Local time 4:32 PM',
        avatar: { src: IMAGE },
        ...attrs,
      })
  },
})

export const usage: MantineDemo = {
  type: 'configurator',
  component: Wrapper,
  code,
  centered: true,
  maxWidth: 320,
  controls: [
    { prop: 'size', type: 'size', libraryValue: 'md', initialValue: 'md' },
    {
      prop: 'textPosition',
      type: 'segmented',
      data: [
        { value: 'after', label: 'After' },
        { value: 'before', label: 'Before' },
        { value: 'below', label: 'Below' },
      ],
      initialValue: 'after',
      libraryValue: 'after',
    },
    {
      prop: 'textAlignment',
      type: 'segmented',
      data: [
        { value: 'start', label: 'Start' },
        { value: 'center', label: 'Center' },
      ],
      initialValue: 'start',
      libraryValue: 'start',
    },
    {
      prop: 'presence',
      type: 'select',
      data: [
        'none',
        'available',
        'away',
        'busy',
        'do-not-disturb',
        'offline',
        'out-of-office',
        'blocked',
        'unknown',
      ],
      initialValue: 'available',
      libraryValue: 'none',
    },
  ],
}
