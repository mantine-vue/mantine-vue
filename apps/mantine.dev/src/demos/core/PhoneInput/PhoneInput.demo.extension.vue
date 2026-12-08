<script setup lang="ts">
import { ref } from 'vue'
import { Code, PhoneInput } from '@mantine-vue/core'

const value = ref('+12025551234x1234')
</script>

<template>
  <div>
    <PhoneInput
      v-model="value"
      label="Office phone"
      description="Enter an extension after x"
      with-extension
    />
    <Code block mt="md">{{ value }}</Code>
  </div>
</template>
