<script setup lang="ts">
import { ref } from 'vue'
import { Button, Group, NumberInput, TextInput } from '@mantine-vue/core'
import { usePdfContext } from '../../PdfViewer.context'

defineOptions({ name: 'PdfScaleDialog' })

const emit = defineEmits<{ close: [] }>()
const { labels, ui } = usePdfContext()
const { factor, unit: currentUnit, precision: currentPrecision } = ui.measurementScale.value
const value = ref<number | string>(Math.round(factor * 72 * 1e4) / 1e4)
const unit = ref(currentUnit)
const precision = ref<number | string>(currentPrecision)

function submit() {
  const inch = Number(value.value)

  if (inch > 0 && unit.value.trim()) {
    ui.measurementScale.value = {
      factor: inch / 72,
      unit: unit.value.trim(),
      precision: Math.min(6, Math.max(0, Number(precision.value) || 0)),
    }
    emit('close')
  }
}
</script>

<template>
  <form @submit.prevent="submit">
    <Group gap="xs" align="flex-end" grow>
      <NumberInput v-model="value" :label="labels.scaleText" :min="0.0001" :decimal-scale="4" />
      <TextInput v-model="unit" :label="labels.scaleUnit" />
    </Group>
    <NumberInput v-model="precision" mt="sm" :label="labels.precision" :min="0" :max="6" />
    <Group justify="flex-end" mt="lg" gap="xs">
      <Button variant="default" @click="emit('close')">{{ labels.cancel }}</Button>
      <Button type="submit" :disabled="!(Number(value) > 0) || !unit.trim()">{{
        labels.apply
      }}</Button>
    </Group>
  </form>
</template>
