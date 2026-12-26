<script setup lang="ts">
import { computed, ref, watch, type Component } from 'vue'
import { Button, Group, Modal, Text } from '@mantine-vue/core'
import type { PdfConfirmation, PdfDialog } from '../../composables/create-ui'
import { usePdfContext } from '../../PdfViewer.context'
import PdfAddTextDialog from '../dialogs/PdfAddTextDialog.vue'
import PdfDesignDialog from '../dialogs/PdfDesignDialog.vue'
import PdfDigitalSignatureDialog from '../dialogs/PdfDigitalSignatureDialog.vue'
import PdfLinkDialog from '../dialogs/PdfLinkDialog.vue'
import PdfMetadataDialog from '../dialogs/PdfMetadataDialog.vue'
import PdfPasswordDialog from '../dialogs/PdfPasswordDialog.vue'
import PdfPrintDialog from '../dialogs/PdfPrintDialog.vue'
import PdfProtectDialog from '../dialogs/PdfProtectDialog.vue'
import PdfRecognizeDialog from '../dialogs/PdfRecognizeDialog.vue'
import PdfRedactDialog from '../dialogs/PdfRedactDialog.vue'
import PdfScaleDialog from '../dialogs/PdfScaleDialog.vue'
import PdfShortcutsDialog from '../dialogs/PdfShortcutsDialog.vue'
import PdfSignatureDialog from '../dialogs/PdfSignatureDialog.vue'
import PdfSplitDialog from '../dialogs/PdfSplitDialog.vue'
import PdfStampDialog from '../dialogs/PdfStampDialog.vue'

defineOptions({ name: 'PdfDialogs' })

const { ui, labels, getStyles, controller, compact } = usePdfContext()

const DIALOGS: Record<PdfDialog, Component> = {
  addText: PdfAddTextDialog,
  print: PdfPrintDialog,
  signature: PdfSignatureDialog,
  digitalSignature: PdfDigitalSignatureDialog,
  protect: PdfProtectDialog,
  metadata: PdfMetadataDialog,
  redact: PdfRedactDialog,
  design: PdfDesignDialog,
  stamp: PdfStampDialog,
  link: PdfLinkDialog,
  scale: PdfScaleDialog,
  split: PdfSplitDialog,
  recognize: PdfRecognizeDialog,
  shortcuts: PdfShortcutsDialog,
}
const titles = computed<Record<PdfDialog, string>>(() => ({
  addText: labels.value.tool.addText,
  print: labels.value.printTitle,
  signature: labels.value.signatureTitle,
  digitalSignature: labels.value.digitalTitle,
  protect: labels.value.protectTitle,
  metadata: labels.value.properties,
  redact: labels.value.redactTitle,
  design: labels.value.designTitle,
  stamp: labels.value.stampTitle,
  link: labels.value.linkTitle,
  scale: labels.value.scaleTitle,
  split: labels.value.splitDocument,
  recognize: labels.value.recognizeText,
  shortcuts: labels.value.shortcuts,
}))

/** Keeps the content while a dialog fades out. */
const shown = ref<PdfDialog | null>(null)
const request = ref<PdfConfirmation | null>(null)

watch(
  ui.dialog,
  (value) => {
    shown.value = value ?? shown.value

    if (!value) {
      ui.area.value = null
    }
  },
  { immediate: true, flush: 'sync' },
)
watch(ui.confirmation, (value) => {
  request.value = value ?? request.value
})

const close = () => {
  ui.dialog.value = null
}
const cancel = () => {
  ui.confirmation.value = null
}

function confirm() {
  const { value } = ui.confirmation

  cancel()
  value?.onConfirm()
}
</script>

<template>
  <Modal
    v-bind="getStyles('portal')"
    :opened="!!ui.dialog.value"
    :title="shown ? titles[shown] : undefined"
    :close-button-props="{ 'aria-label': labels.close }"
    :full-screen="compact"
    centered
    @close="close"
  >
    <component :is="DIALOGS[shown]" v-if="shown" :key="shown" @close="close" />
  </Modal>
  <Modal
    v-bind="getStyles('portal')"
    :opened="!!controller.passwordRequest.value"
    :title="labels.passwordTitle"
    :close-button-props="{ 'aria-label': labels.close }"
    size="sm"
    centered
    @close="controller.passwordRequest.value?.cancel()"
  >
    <PdfPasswordDialog />
  </Modal>
  <Modal
    v-bind="getStyles('portal')"
    :opened="!!ui.confirmation.value"
    :title="request?.title"
    :close-button-props="{ 'aria-label': labels.close }"
    size="sm"
    centered
    @close="cancel"
  >
    <Text size="sm" style="overflow-wrap: anywhere">{{ request?.message }}</Text>
    <Group justify="flex-end" mt="lg" gap="xs">
      <Button variant="default" size="sm" data-autofocus @click="cancel">{{
        labels.cancel
      }}</Button>
      <Button :color="request?.danger ? 'red' : undefined" size="sm" @click="confirm">
        {{ request?.confirmLabel }}
      </Button>
    </Group>
  </Modal>
</template>
