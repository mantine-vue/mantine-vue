<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  Button,
  Group,
  NumberInput,
  Select,
  SimpleGrid,
  Slider,
  Text,
  TextInput,
} from '@mantine-vue/core'
import { readImage } from '../../composables/create-files'
import { parsePageRange } from '../../core/pages'
import type { PdfDecoration, PdfDecorationPosition } from '../../types'
import { usePdfContext } from '../../PdfViewer.context'
import PdfButton from '../parts/PdfButton.vue'
import PdfColorPopover from '../parts/PdfColorPopover.vue'

defineOptions({ name: 'PdfDesignDialog' })

const emit = defineEmits<{ close: [] }>()
const { controller, labels, getStyles, actionContext } = usePdfContext()
const { pages } = controller
const list = computed(() => pages.decorations.value)
const selectedId = ref(list.value[0]?.id ?? null)
const current = computed(() => list.value.find(({ id }) => id === selectedId.value) ?? null)
const count = computed(() => controller.pageList.value.length)
const isRangeValid = computed(
  () => !current.value?.pages || !!parsePageRange(current.value.pages, count.value)?.length,
)

const add = (kind: PdfDecoration['kind']) =>
  controller.attempt(() => {
    selectedId.value = pages.addDecoration({ kind }).id
  })
const update = (changes: Partial<PdfDecoration>) => {
  if (current.value) {
    const { id } = current.value

    void controller.attempt(() => pages.updateDecoration(id, changes))
  }
}

const chooseImage = () =>
  controller.attempt(async () => {
    const [file] = await actionContext.value.pickFile('image/*')

    if (file) {
      update({ image: (await readImage(file, 1200)).image })
    }
  })
</script>

<template>
  <Group gap="xs">
    <Button
      v-for="(label, kind) in labels.decorations"
      :key="kind"
      size="compact-sm"
      variant="default"
      @click="add(kind)"
    >
      + {{ label }}
    </Button>
  </Group>
  <p v-if="list.length === 0" v-bind="getStyles('empty')">{{ labels.noDecorations }}</p>
  <div
    v-for="item in list"
    v-else
    :key="item.id"
    v-bind="getStyles('listItem')"
    :data-active="item.id === selectedId || undefined"
  >
    <button
      type="button"
      v-bind="getStyles('listText')"
      :aria-pressed="item.id === selectedId"
      @click="selectedId = item.id"
    >
      <span>{{ labels.decorations[item.kind] }}</span>
      <small dir="auto">{{ item.image ? labels.tool.image : item.text }}</small>
    </button>
    <PdfButton
      icon="trash"
      color="red"
      :label="`${labels.delete}: ${labels.decorations[item.kind]}`"
      :size="28"
      @click="controller.attempt(() => pages.removeDecoration(item.id))"
    />
  </div>
  <div v-if="current" v-bind="getStyles('form')">
    <TextInput
      v-if="!current.image"
      size="sm"
      :label="labels.decorationText"
      :description="labels.decorationHint"
      :model-value="current.text ?? ''"
      dir="auto"
      @update:model-value="update({ text: $event })"
    />
    <Group
      v-if="current.kind === 'watermark' || current.kind === 'header' || current.kind === 'footer'"
      gap="xs"
    >
      <Button size="compact-sm" variant="default" @click="chooseImage">{{
        labels.tool.image
      }}</Button>
      <Button
        v-if="current.image"
        size="compact-sm"
        variant="subtle"
        color="red"
        @click="update({ image: undefined })"
        >{{ labels.remove }}</Button
      >
    </Group>
    <SimpleGrid :cols="2" spacing="sm">
      <Select
        size="sm"
        :label="labels.decorationPosition"
        :data="Object.entries(labels.positions).map(([value, label]) => ({ value, label }))"
        :model-value="current.position"
        :allow-deselect="false"
        @update:model-value="update({ position: $event as PdfDecorationPosition })"
      />
      <TextInput
        size="sm"
        :label="labels.decorationPages"
        :model-value="current.pages ?? ''"
        :error="isRangeValid ? undefined : labels.invalidRange"
        @update:model-value="update({ pages: $event || undefined })"
      />
      <NumberInput
        size="sm"
        :label="labels.fontSize"
        :min="4"
        :max="300"
        :model-value="current.fontSize"
        @update:model-value="Number($event) >= 4 && update({ fontSize: Number($event) })"
      />
      <NumberInput
        size="sm"
        :label="labels.rotation"
        :min="-180"
        :max="180"
        suffix="°"
        :model-value="current.rotation"
        @update:model-value="update({ rotation: Number($event) || 0 })"
      />
      <NumberInput
        v-if="current.position !== 'center'"
        size="sm"
        :label="labels.decorationMargin"
        :min="0"
        :max="400"
        :model-value="current.margin"
        @update:model-value="update({ margin: Number($event) || 0 })"
      />
      <template v-if="current.text?.includes('{number}')">
        <NumberInput
          size="sm"
          :label="labels.decorationStart"
          :min="0"
          :model-value="current.start ?? 1"
          @update:model-value="update({ start: Number($event) || 0 })"
        />
        <NumberInput
          size="sm"
          :label="labels.decorationDigits"
          :min="1"
          :max="12"
          :model-value="current.digits ?? 6"
          @update:model-value="update({ digits: Number($event) || 1 })"
        />
      </template>
    </SimpleGrid>
    <div v-if="!current.image" v-bind="getStyles('propertyRow')">
      <span>{{ labels.color }}</span>
      <PdfColorPopover
        :label="labels.color"
        :model-value="current.color"
        @update:model-value="$event && update({ color: $event })"
      />
    </div>
    <Text size="sm">{{ labels.opacity }}</Text>
    <Slider
      :min="5"
      :max="100"
      :step="5"
      size="sm"
      :label="null"
      :thumb-label="labels.opacity"
      :model-value="Math.round(current.opacity * 100)"
      @update:model-value="update({ opacity: $event / 100 })"
    />
  </div>
  <Group justify="flex-end" mt="lg">
    <Button @click="emit('close')">{{ labels.done }}</Button>
  </Group>
</template>
