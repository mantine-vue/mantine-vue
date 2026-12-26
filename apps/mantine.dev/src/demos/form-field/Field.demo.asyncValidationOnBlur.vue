<script setup lang="ts">
import { Loader, TextInput } from '@mantine-vue/core'
import { useField } from '@mantine-vue/form'

function validateAsync(value: string) {
  return new Promise<string | null>((resolve) => {
    setTimeout(() => {
      resolve(value === 'mantine' ? null : 'Value must be "mantine"')
    }, 800)
  })
}

const field = useField({
  initialValue: '',
  validateOnBlur: true,
  validate: validateAsync,
})

const { isValidating } = field
</script>

<template>
  <TextInput v-bind="field.getInputProps()" label="Enter 'mantine'" placeholder="Enter 'mantine'">
    <template #rightSection><Loader v-if="isValidating" :size="18" /></template>
  </TextInput>
</template>
