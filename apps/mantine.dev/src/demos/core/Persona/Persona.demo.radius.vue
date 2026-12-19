<script setup lang="ts">
import { Persona, Stack } from '@mantine-vue/core'

const avatar = {
  src: 'https://raw.githubusercontent.com/mantinedev/mantine/master/.demo/avatars/avatar-1.png',
}
const radii = [
  { label: 'radius: 1000px (default)', radius: undefined },
  { label: 'radius: xl', radius: 'xl' },
  { label: 'radius: md', radius: 'md' },
  { label: 'radius: 0', radius: 0 },
]
</script>

<template>
  <Stack>
    <Persona
      v-for="item in radii"
      :key="item.label"
      name="Vitaly Rtishchev"
      :secondary-text="item.label"
      :avatar="avatar"
      presence="available"
      :radius="item.radius"
    />
  </Stack>
</template>
