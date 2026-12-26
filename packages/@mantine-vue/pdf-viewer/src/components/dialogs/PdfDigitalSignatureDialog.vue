<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import {
  Alert,
  Button,
  Checkbox,
  FileInput,
  Group,
  PasswordInput,
  Text,
  TextInput,
} from '@mantine-vue/core'
import { toError } from '../../composables/create-core'
import { usePdfContext } from '../../PdfViewer.context'

defineOptions({ name: 'PdfDigitalSignatureDialog' })

const emit = defineEmits<{ close: [] }>()
const { controller, labels, ui, config } = usePdfContext()

/** Applications can sign with a key on a server or a card instead of a file. */
const hasSigner = computed(() => !!config.value.signOptions?.signer)
const file = shallowRef<File | null>(null)
const password = ref('')
const reason = ref('')
const location = ref('')
const isVisible = ref(true)
const isBusy = ref(false)
const error = ref('')
const openFields = computed(() =>
  controller.forms.ordered.value.filter(({ type, signed }) => type === 'signature' && !signed),
)

async function sign() {
  if (isBusy.value || (!hasSigner.value && !file.value)) {
    return
  }

  isBusy.value = true
  error.value = ''

  try {
    const signer = config.value.signOptions?.signer ?? {
      certificate: new Uint8Array(await file.value!.arrayBuffer()),
      password: password.value,
    }
    const fieldName = config.value.signOptions?.fieldName ?? openFields.value[0]?.name
    const center = ui.getVisibleCenter()
    const area = ui.area.value
    const { warnings } = await controller.signatures.sign({
      ...config.value.signOptions,
      signer,
      fieldName,
      reason: reason.value || undefined,
      location: location.value || undefined,
      placement:
        area ??
        (!fieldName && isVisible.value && center
          ? {
              pageId: center.pageId,
              rect: { x: center.at.x - 100, y: center.at.y - 30, width: 200, height: 60 },
            }
          : undefined),
    })

    ui.notify(warnings[0] ?? labels.value.digitalDone, 'success')
    ui.sidebar.value = 'signatures'
    emit('close')
    void controller.attempt(controller.signatures.verify)
  } catch (cause) {
    const { code, message } = toError(cause)

    error.value = code === 'failed' ? message : labels.value.errors[code]
  } finally {
    password.value = ''
    isBusy.value = false
  }
}
</script>

<template>
  <form @submit.prevent="sign">
    <Text size="sm" mb="md">{{ labels.digitalText }}</Text>
    <template v-if="!hasSigner">
      <FileInput
        v-model="file as File"
        :label="labels.digitalFile"
        accept=".p12,.pfx,application/x-pkcs12"
        required
      />
      <PasswordInput
        v-model="password"
        mt="sm"
        :label="labels.digitalPassword"
        autocomplete="off"
      />
    </template>
    <TextInput v-model="reason" mt="sm" :label="labels.digitalReason" />
    <TextInput v-model="location" mt="sm" :label="labels.digitalLocation" />
    <Checkbox
      v-if="openFields.length === 0 && !ui.area.value"
      v-model="isVisible"
      mt="md"
      :label="labels.digitalPlacement"
    />
    <Alert v-if="error" color="red" mt="md" role="alert">{{ error }}</Alert>
    <Group justify="flex-end" mt="lg" gap="xs">
      <Button variant="default" @click="emit('close')">{{ labels.cancel }}</Button>
      <Button type="submit" :loading="isBusy" :disabled="!hasSigner && !file">{{
        labels.digitalSign
      }}</Button>
    </Group>
  </form>
</template>
