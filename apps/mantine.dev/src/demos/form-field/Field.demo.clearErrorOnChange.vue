<script setup lang="ts">
import { Button, TextInput } from '@mantine-vue/core'
import { useField } from '@mantine-vue/form'

const field = useField({
  initialValue: '',
  clearErrorOnChange: false,
  validate: (value) => (value.trim().length < 2 ? 'Value is too short' : null),
})
</script>

<template>
  <TextInput v-bind="field.getInputProps()" label="Name" placeholder="Enter your name" mb="md" />
  <Button @click="field.validate">Validate</Button>
</template>
