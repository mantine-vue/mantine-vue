import { defineComponent, h } from 'vue'
import { PersonaStylesApi } from '@docs/styles-api'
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
    presence="available"
    {{props}}
  />
</template>
`

const Wrapper = defineComponent({
  name: 'PersonaStylesApiDemo',
  inheritAttrs: false,
  setup(_props, { attrs }) {
    return () =>
      h(Persona, {
        name: 'Vitaly Rtishchev',
        secondaryText: 'Creator of Mantine',
        tertiaryText: 'Local time 4:32 PM',
        avatar: { src: IMAGE },
        presence: 'available',
        ...attrs,
      })
  },
})

export const stylesApi: MantineDemo = {
  type: 'styles-api',
  data: PersonaStylesApi,
  component: Wrapper,
  code,
  centered: true,
  maxWidth: 320,
}
