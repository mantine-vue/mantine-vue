<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { Alert, Badge, Button, Loader } from '@mantine-vue/core'
import type { PdfSignatureInfo } from '../../types'
import { usePdfContext } from '../../PdfViewer.context'
import PdfActionIcon from './PdfActionIcon.vue'

defineOptions({ name: 'PdfSignatureList' })

const { controller, labels, getStyles, config, ui } = usePdfContext()
const { signatures } = controller
const COLORS = { valid: 'teal', invalid: 'red', unknown: 'yellow' } as const

const verify = () => controller.attempt(signatures.verify)

onMounted(() => {
  if (!signatures.verified.value) {
    void verify()
  }
})

const list = computed(() => signatures.verified.value ?? [])

const getDate = (info: PdfSignatureInfo) => {
  const value = info.timestamp ?? info.signedAt

  return value
    ? labels.value.signedOn(
        new Date(value).toLocaleString(config.value.locale, {
          dateStyle: 'medium',
          timeStyle: 'short',
        }),
        !!info.timestamp,
      )
    : ''
}
</script>

<template>
  <div v-bind="getStyles('panelBody')">
    <Loader v-if="signatures.isVerifying.value" size="sm" />
    <p v-else-if="list.length === 0" v-bind="getStyles('empty')">{{ labels.noSignatures }}</p>
    <Alert
      v-if="list.length > 0 && signatures.hasUnsavedChanges.value"
      color="yellow"
      variant="light"
      p="xs"
      mb="xs"
    >
      {{ labels.unsavedAfterSigning }}
    </Alert>
    <div
      v-for="info in list"
      :key="info.fieldName"
      v-bind="getStyles('card')"
      :data-status="info.status"
    >
      <div v-bind="getStyles('cardHeader')">
        <strong dir="auto">
          {{
            info.kind === 'timestamp'
              ? labels.documentTimestamp
              : labels.signedBy(info.signer ?? labels.unknownAuthor)
          }}
        </strong>
        <Badge :color="COLORS[info.status]" variant="light" size="sm">
          {{ labels.signatureStatus[info.status] }}
        </Badge>
      </div>
      <small>{{ getDate(info) }}</small>
      <small v-if="info.issuer" dir="auto">{{ labels.issuedBy(info.issuer) }}</small>
      <small v-if="info.reason" dir="auto">{{ labels.digitalReason }}: {{ info.reason }}</small>
      <small v-if="info.location" dir="auto">
        {{ labels.digitalLocation }}: {{ info.location }}
      </small>
      <ul v-if="info.problems.length > 0" v-bind="getStyles('problems')">
        <li v-for="problem in info.problems" :key="problem">
          {{ labels.signatureProblems[problem] }}
        </li>
      </ul>
      <Button
        v-if="controller.forms.getByName(info.fieldName)"
        size="compact-xs"
        variant="subtle"
        @click="ui.showField(info.fieldName)"
      >
        {{ labels.panels.fields }}
      </Button>
    </div>
    <Button
      variant="subtle"
      size="compact-sm"
      mt="xs"
      :disabled="signatures.isVerifying.value"
      @click="verify"
    >
      <template #leftSection><PdfActionIcon icon="shield" :size="14" /></template>
      {{ labels.verify }}
    </Button>
  </div>
</template>
