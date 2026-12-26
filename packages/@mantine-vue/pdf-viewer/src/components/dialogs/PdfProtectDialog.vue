<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { Button, Checkbox, Group, PasswordInput, SimpleGrid, Text } from '@mantine-vue/core'
import type { PdfDocumentPermissions } from '../../types'
import { usePdfContext } from '../../PdfViewer.context'

defineOptions({ name: 'PdfProtectDialog' })

const emit = defineEmits<{ close: [] }>()
const { controller, labels, ui } = usePdfContext()
const { security } = controller
const current = controller.state.value.protection || undefined
const userPassword = ref('')
const ownerPassword = ref('')
const permissions = reactive<PdfDocumentPermissions>({
  print: true,
  copy: true,
  modify: true,
  annotate: true,
  fillForms: true,
  assemble: true,
  ...current?.permissions,
})
const isRestricted = computed(() => Object.values(permissions).some((allowed) => !allowed))
const isValid = computed(() => !!userPassword.value || !!ownerPassword.value)

function protect() {
  if (!isValid.value) {
    return
  }

  void controller.attempt(() => {
    security.protect({
      userPassword: userPassword.value || undefined,
      ownerPassword: ownerPassword.value || undefined,
      permissions: isRestricted.value ? { ...permissions } : undefined,
    })
    ui.notify(labels.value.protectDone, 'success')
  })
  emit('close')
}

function unprotect() {
  void controller.attempt(() => {
    security.unprotect()
    ui.notify(labels.value.unprotectDone, 'success')
  })
  emit('close')
}
</script>

<template>
  <form autocomplete="off" @submit.prevent="protect">
    <Text size="sm" mb="md">{{ labels.protectText }}</Text>
    <PasswordInput
      v-model="userPassword"
      :label="labels.userPassword"
      autocomplete="new-password"
    />
    <PasswordInput
      v-model="ownerPassword"
      mt="sm"
      :label="labels.ownerPassword"
      autocomplete="new-password"
    />
    <SimpleGrid :cols="2" mt="md" spacing="xs">
      <Checkbox
        v-for="(label, name) in labels.permissions"
        :key="name"
        v-model="permissions[name]"
        size="sm"
        :label="label"
      />
    </SimpleGrid>
    <Text size="xs" mt="md">{{ labels.protectHint }}</Text>
    <Group justify="flex-end" mt="lg" gap="xs">
      <Button v-if="security.isProtected.value" variant="subtle" color="red" @click="unprotect">
        {{ labels.unprotect }}
      </Button>
      <Button variant="default" @click="emit('close')">{{ labels.cancel }}</Button>
      <Button type="submit" :disabled="!isValid">{{ labels.protect }}</Button>
    </Group>
  </form>
</template>
