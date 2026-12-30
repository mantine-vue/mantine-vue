<script setup lang="ts">
import { Button, TextInput } from '@mantine-vue/core'
import { useField } from '@mantine-vue/form'

const field = useField({
  initialValue: '',
  mode: 'uncontrolled',
  validate: (value) => (value.trim().length < 2 ? 'Value is too short' : null),
})

const { key } = field
</script>

<template>
  <TextInput
    :key="key"
    v-bind="field.getInputProps()"
    label="Name"
    placeholder="Enter your name"
    mb="md"
  />
  <Button @click="field.validate">Validate</Button>
</template>
