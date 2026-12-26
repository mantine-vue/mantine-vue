<script setup lang="ts">
import { ref } from 'vue'
import { Alert, Button, Group, Stepper } from '@mantine-vue/core'
import {
  createPdfAuditLog,
  PdfViewer,
  usePdfViewer,
  type PdfAuditEntry,
} from '@mantine-vue/pdf-viewer'
import './pdf-engines'

const step = ref(0)
const trail = ref<PdfAuditEntry[]>([])
const log = createPdfAuditLog({ onEntry: (entry) => void trail.value.push(entry) })
const controller = usePdfViewer({
  source: '/pdf/agreement.pdf',
  user: { id: 'ada', name: 'Ada Stone' },
  plugins: [log.plugin],
  readOnly: () => step.value === 2,
})
const problem = ref('')

function next() {
  const open = controller.forms
    .validate()
    .filter(
      (name) => step.value === 1 || !controller.forms.getByName(name)?.type.startsWith('signature'),
    )

  problem.value = open.length > 0 ? `Please complete: ${open.join(', ')}` : ''

  if (!problem.value) {
    step.value += 1
    controller.view.goTo(step.value === 1 ? 3 : 0)
  }
}
</script>

<template>
  <Stepper :active="step" mb="md" size="sm">
    <Stepper.Step label="Fill in" />
    <Stepper.Step label="Sign" />
    <Stepper.Completed
      >This copy is now read-only. The audit log has {{ trail.length }} entries.</Stepper.Completed
    >
  </Stepper>
  <Alert v-if="problem" color="red" mb="md">{{ problem }}</Alert>
  <PdfViewer
    :controller="controller"
    :sections="{ modes: false, open: false, more: false }"
    :modes="['view']"
    style="height: 560px"
  />
  <Group justify="flex-end" mt="md">
    <Button v-if="step < 2" :disabled="!controller.forms.isLoaded.value" @click="next">{{
      step === 0 ? 'Continue to sign' : 'Finish'
    }}</Button>
    <Button
      v-else
      @click="controller.output.download({ flattenForms: true, flattenAnnotations: true })"
    >
      Download the contract
    </Button>
  </Group>
</template>
