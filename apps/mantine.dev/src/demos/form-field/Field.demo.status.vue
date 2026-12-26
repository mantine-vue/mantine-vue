<script setup lang="ts">
import { Text, TextInput } from '@mantine-vue/core'
import { useField } from '@mantine-vue/form'

const field = useField({
  initialValue: '',
})
</script>

<template>
  <TextInput v-bind="field.getInputProps()" label="Name" placeholder="Enter your name" mb="md" />

  <Text fz="sm">
    Dirty:
    <Text span inherit :c="field.isDirty() ? 'red' : 'teal'">
      {{ field.isDirty() ? 'dirty' : 'not dirty' }}
    </Text>
  </Text>
  <Text fz="sm">
    Touched:
    <Text span inherit :c="field.isTouched() ? 'red' : 'teal'">
      {{ field.isTouched() ? 'touched' : 'not touched' }}
    </Text>
  </Text>
</template>
