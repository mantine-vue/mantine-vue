<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import {
  Button,
  Checkbox,
  ColorSwatch,
  Group,
  SegmentedControl,
  Tabs,
  Text,
  TextInput,
  UnstyledButton,
} from '@mantine-vue/core'
import {
  createTypedSignature,
  createUploadedSignature,
  SIGNATURE_FONTS,
  type PdfSignatureImage,
} from '../../core/signature-image'
import type { PdfSavedSignature } from '../../types'
import { usePdfContext } from '../../PdfViewer.context'
import PdfButton from '../parts/PdfButton.vue'
import { PdfSignaturePad } from '../PdfSignaturePad'

defineOptions({ name: 'PdfSignatureDialog' })

const emit = defineEmits<{ close: [] }>()
const { controller, labels, getStyles, ui, actionContext } = usePdfContext()
const { signatures } = controller
const COLORS = ['#1a1a1a', '#1c4fd8', '#c92a2a']

const kind = ref<PdfSavedSignature['kind']>('signature')
const tab = ref<string | null>('draw')
const color = ref(COLORS[0]!)
const text = ref(controller.user.value?.name ?? '')
const font = ref(SIGNATURE_FONTS[0]!)
const isKept = ref(true)
const drawn = shallowRef<PdfSignatureImage | null>(null)
const uploaded = shallowRef<PdfSignatureImage | null>(null)
const pad = ref<{ clear: () => void } | null>(null)

const typed = computed(() =>
  tab.value === 'type'
    ? createTypedSignature(text.value, { font: font.value, color: color.value })
    : null,
)
const current = computed(() =>
  tab.value === 'draw' ? drawn.value : tab.value === 'type' ? typed.value : uploaded.value,
)
const saved = computed(() => signatures.saved.value.filter((item) => item.kind === kind.value))

watch(kind, (value) => {
  const name = controller.user.value?.name ?? ''

  text.value =
    value === 'initials'
      ? name
          .split(/\s+/)
          .map((part) => part[0] ?? '')
          .join('')
      : name
  drawn.value = null
  pad.value?.clear()
})

const upload = () =>
  controller.attempt(async () => {
    const [file] = await actionContext.value.pickFile('image/png,image/jpeg,image/webp')

    if (file) {
      uploaded.value = await createUploadedSignature(file)
    }
  })

function use(signature: PdfSignatureImage) {
  const field = ui.signingField.value

  emit('close')
  void controller.attempt(() => {
    if (field) {
      signatures.signField(field, { ...signature, kind: kind.value })
      ui.signingField.value = null
      return
    }

    const width = kind.value === 'initials' ? 70 : 160

    ui.setTool('signature')
    ui.placement.value = {
      image: signature.image,
      width,
      height: (width * signature.height) / Math.max(1, signature.width),
    }
  })
}

function submit() {
  const { value } = current

  if (value) {
    if (isKept.value) {
      void controller.attempt(() => signatures.save({ ...value, kind: kind.value }))
    }

    use(value)
  }
}
</script>

<template>
  <SegmentedControl
    v-model="kind"
    :data="Object.entries(labels.signatureKinds).map(([value, label]) => ({ value, label }))"
    size="xs"
    mb="md"
    :aria-label="labels.signatureTitle"
  />
  <template v-if="saved.length > 0">
    <Text size="sm" mb="xs">{{ labels.signatureSaved }}</Text>
    <div v-bind="getStyles('signatureGrid')">
      <div v-for="item in saved" :key="item.id" v-bind="getStyles('savedSignature')">
        <UnstyledButton :aria-label="labels.signatureUse" @click="use(item)">
          <img :src="item.image" alt="" />
        </UnstyledButton>
        <PdfButton
          icon="x"
          :label="labels.signatureDelete"
          :size="22"
          @click="controller.attempt(() => signatures.removeSaved(item.id))"
        />
      </div>
    </div>
  </template>
  <Tabs v-model="tab">
    <Tabs.List>
      <Tabs.Tab value="draw">{{ labels.signatureDraw }}</Tabs.Tab>
      <Tabs.Tab value="type">{{ labels.signatureType }}</Tabs.Tab>
      <Tabs.Tab value="upload">{{ labels.signatureUpload }}</Tabs.Tab>
    </Tabs.List>
    <Tabs.Panel value="draw" pt="sm">
      <PdfSignaturePad
        ref="pad"
        :color="color"
        :label="labels.signaturePad"
        @change="drawn = $event"
      />
    </Tabs.Panel>
    <Tabs.Panel value="type" pt="sm">
      <TextInput v-model="text" :label="labels.signatureTyped" dir="auto" />
      <div v-bind="getStyles('signatureFonts')" role="radiogroup" :aria-label="labels.fontFamily">
        <UnstyledButton
          v-for="(family, index) in SIGNATURE_FONTS"
          :key="family"
          role="radio"
          :aria-checked="font === family"
          :aria-label="`${labels.fontFamily} ${index + 1}`"
          :data-active="font === family || undefined"
          :style="{ fontFamily: family, color }"
          @click="font = family"
        >
          {{ text || labels.signatureTyped }}
        </UnstyledButton>
      </div>
    </Tabs.Panel>
    <Tabs.Panel value="upload" pt="sm">
      <div v-bind="getStyles('signaturePreview')">
        <img v-if="uploaded" :src="uploaded.image" alt="" />
        <Button variant="default" size="sm" @click="upload">{{ labels.signatureChoose }}</Button>
      </div>
    </Tabs.Panel>
  </Tabs>
  <Group justify="space-between" mt="sm">
    <Group v-if="tab !== 'upload'" gap="xs" role="radiogroup" :aria-label="labels.color">
      <ColorSwatch
        v-for="item in COLORS"
        :key="item"
        component="button"
        type="button"
        role="radio"
        :aria-checked="color === item"
        :aria-label="`${labels.color} ${item}`"
        :color="item"
        :size="22"
        :style="{
          cursor: 'pointer',
          outline: color === item ? '2px solid var(--mantine-primary-color-filled)' : undefined,
          outlineOffset: '2px',
        }"
        @click="color = item"
      />
    </Group>
    <Button
      v-if="tab === 'draw'"
      size="compact-sm"
      variant="subtle"
      color="gray"
      @click="pad?.clear()"
    >
      {{ labels.signatureClear }}
    </Button>
  </Group>
  <Group justify="space-between" mt="lg" gap="xs">
    <Checkbox v-model="isKept" size="sm" :label="labels.signatureSave" />
    <Group gap="xs">
      <Button variant="default" @click="emit('close')">{{ labels.cancel }}</Button>
      <Button :disabled="!current" @click="submit">{{ labels.done }}</Button>
    </Group>
  </Group>
</template>
