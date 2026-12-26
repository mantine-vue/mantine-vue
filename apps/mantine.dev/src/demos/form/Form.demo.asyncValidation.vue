<script setup lang="ts">
import { Button, Group, Loader, TextInput } from '@mantine-vue/core'
import { isEmail, useForm } from '@mantine-vue/form'

// Simulates an async API call to check if the username is available
function checkUsernameAvailability(username: string, signal?: AbortSignal) {
  return new Promise<string | null>((resolve, reject) => {
    const timer = setTimeout(() => {
      const taken = ['admin', 'user', 'test', 'mantine']
      resolve(taken.includes(username.toLowerCase()) ? 'Username is already taken' : null)
    }, 800)

    signal?.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(new DOMException('Aborted', 'AbortError'))
    })
  })
}

const form = useForm({
  mode: 'uncontrolled',
  initialValues: { username: '', email: '' },
  validate: {
    username: async (value, _values, _path, signal) => {
      if (value.trim().length < 3) {
        return 'Username must be at least 3 characters'
      }

      return checkUsernameAvailability(value, signal)
    },
    email: isEmail('Invalid email'),
  },
})

const { submitting, validating } = form
</script>

<template>
  <form @submit="form.onSubmit((values) => console.log(values))($event)">
    <TextInput
      :key="form.key('username')"
      with-asterisk
      label="Username"
      placeholder="Pick a username"
      :disabled="submitting"
      v-bind="form.getInputProps('username')"
    >
      <template #rightSection><Loader v-if="validating" :size="16" /></template>
    </TextInput>

    <TextInput
      :key="form.key('email')"
      with-asterisk
      mt="md"
      label="Email"
      placeholder="your@email.com"
      :disabled="submitting"
      v-bind="form.getInputProps('email')"
    />

    <Group justify="flex-end" mt="md">
      <Button type="submit" :loading="submitting">Submit</Button>
    </Group>
  </form>
</template>
