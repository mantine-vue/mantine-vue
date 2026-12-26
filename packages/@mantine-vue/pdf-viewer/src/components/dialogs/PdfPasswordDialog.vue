<script setup lang="ts">
import { ref, watch } from 'vue'
import { Button, Group, PasswordInput, Text } from '@mantine-vue/core'
import { usePdfContext } from '../../PdfViewer.context'

defineOptions({ name: 'PdfPasswordDialog' })

const { controller, labels } = usePdfContext()
const password = ref('')
const { passwordRequest } = controller

watch(passwordRequest, () => {
  password.value = ''
})
</script>

<template>
  <form @submit.prevent="password && passwordRequest?.submit(password)">
    <Text size="sm" mb="md">{{ labels.passwordText }}</Text>
    <PasswordInput
      v-model="password"
      :label="labels.password"
      autocomplete="off"
      data-autofocus
      :error="passwordRequest?.reason === 'incorrect' ? labels.passwordWrong : undefined"
    />
    <Group justify="flex-end" mt="lg" gap="xs">
      <Button variant="default" @click="passwordRequest?.cancel()">{{ labels.cancel }}</Button>
      <Button type="submit" :disabled="!password">{{ labels.open }}</Button>
    </Group>
  </form>
</template>
