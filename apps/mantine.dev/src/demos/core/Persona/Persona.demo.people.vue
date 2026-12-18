<script setup lang="ts">
import { Paper, Persona, Stack } from '@mantine-vue/core'
import type { PersonaPresenceValue } from '@mantine-vue/core'

const members: { name: string; role: string; image: string; presence: PersonaPresenceValue }[] = [
  {
    name: 'Emily Johnson',
    role: 'Product manager',
    image: 'https://raw.githubusercontent.com/mantinedev/mantine/master/.demo/avatars/avatar-4.png',
    presence: 'available',
  },
  {
    name: 'Kevin Gilbert',
    role: 'Frontend developer',
    image: 'https://raw.githubusercontent.com/mantinedev/mantine/master/.demo/avatars/avatar-2.png',
    presence: 'do-not-disturb',
  },
  {
    name: 'Mary Smith',
    role: 'UX researcher',
    image: 'https://raw.githubusercontent.com/mantinedev/mantine/master/.demo/avatars/avatar-5.png',
    presence: { status: 'busy', outOfOffice: true },
  },
  {
    name: 'Robert Wolf',
    role: 'Backend developer',
    image: 'https://raw.githubusercontent.com/mantinedev/mantine/master/.demo/avatars/avatar-1.png',
    presence: 'offline',
  },
]
</script>

<template>
  <Paper with-border p="md" radius="md">
    <Stack gap="lg">
      <Persona
        v-for="person in members"
        :key="person.name"
        :name="person.name"
        :secondary-text="person.role"
        :avatar="{ src: person.image }"
        :presence="person.presence"
      />
    </Stack>
  </Paper>
</template>
