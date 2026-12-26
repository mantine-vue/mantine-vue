<script setup lang="ts">
import { Button, Loader, TextInput } from '@mantine-vue/core'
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
  validate: validateAsync,
})

const { isValidating } = field
</script>

<template>
  <TextInput
    v-bind="field.getInputProps()"
    label="Enter 'mantine'"
    placeholder="Enter 'mantine'"
    mb="md"
  >
    <template #rightSection><Loader v-if="isValidating" :size="18" /></template>
  </TextInput>
  <Button @click="field.validate">Validate async</Button>
</template>
