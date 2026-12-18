<script setup lang="ts">
import { Persona } from '@mantine-vue/core'
</script>

<template>
  <Persona>
    <Persona.Avatar
      src="https://raw.githubusercontent.com/mantinedev/mantine/master/.demo/avatars/avatar-1.png"
    />
    <Persona.Presence presence="available" />
    <Persona.Text :level="1">Vitaly Rtishchev</Persona.Text>
    <Persona.Text :level="2">Creator of Mantine</Persona.Text>
  </Persona>
</template>
