<script setup lang="ts">
import { computed } from 'vue'
import { Checkbox, Group, NumberInput, Select, Slider, Text } from '@mantine-vue/core'
import { isMarkup } from '../../core/annotations'
import { TOOL_TYPES } from '../../composables/create-ui'
import type { PdfAnnotation, PdfAnnotationStyle, PdfLineEnding } from '../../types'
import type { PdfIconName } from '../../icons/icon-paths'
import { usePdfContext } from '../../PdfViewer.context'
import PdfButton from './PdfButton.vue'
import PdfColorPopover from './PdfColorPopover.vue'

defineOptions({ name: 'PdfAnnotationProperties' })

const { controller, labels, getStyles, ui, tools, config } = usePdfContext()
const { annotations } = controller

const list = computed(() => annotations.selected.value)
const first = computed(() => list.value[0])

/** Without a selection, the style of the current tool is shown. */
const toolType = computed(() => (list.value.length > 0 ? undefined : TOOL_TYPES[ui.tool.value]))
const type = computed(() => first.value?.type ?? toolType.value)
const DEFAULTS: PdfAnnotationStyle = {
  color: '#e03131',
  fill: null,
  opacity: 1,
  strokeWidth: 2,
  dash: null,
  cloudy: false,
  lineEndings: ['none', 'none'],
  fontSize: 14,
  fontFamily: 'sans',
  bold: false,
  italic: false,
  align: 'left',
}
const style = computed<PdfAnnotationStyle>(
  () =>
    first.value?.style ?? {
      ...DEFAULTS,
      ...(toolType.value ? annotations.styles.value[toolType.value] : undefined),
    },
)
const disabled = computed(() => list.value.some((annotation) => !tools.canEdit(annotation)))

function setStyle(changes: Partial<PdfAnnotationStyle>) {
  void controller.attempt(() => {
    if (list.value.length > 0) {
      annotations.update(
        annotations.selection.value,
        { style: changes },
        { mergeKey: `style:${Object.keys(changes).join()}` },
      )
    } else if (toolType.value) {
      annotations.setStyle(toolType.value, changes)
    }
  })
}

const update = (changes: Partial<Omit<PdfAnnotation, 'style'>>) =>
  controller.attempt(() =>
    annotations.update(annotations.selection.value, changes, {
      mergeKey: Object.keys(changes).join(),
    }),
  )

const isShape = computed(() =>
  ['rectangle', 'ellipse', 'polygon', 'polyline', 'line', 'ink'].includes(type.value ?? ''),
)
const isLine = computed(() => ['line', 'polyline'].includes(type.value ?? ''))
const hasFill = computed(() =>
  ['rectangle', 'ellipse', 'polygon', 'text'].includes(type.value ?? ''),
)
const hasText = computed(() => type.value === 'text')
/** The look of foreign images and stamps is kept as it is. */
const hasOpacity = computed(
  () =>
    !['link', 'note', 'redaction', 'attachment', 'other'].includes(type.value ?? '') &&
    !(
      first.value?.origin &&
      first.value.hasAppearance &&
      ['stamp', 'image', 'signature'].includes(first.value.type) &&
      !first.value.image
    ),
)

const lineStyle = computed(() =>
  style.value.cloudy
    ? 'cloudy'
    : !style.value.dash?.length
      ? 'solid'
      : style.value.dash[0]! <= style.value.strokeWidth
        ? 'dotted'
        : 'dashed',
)
const lineStyles = computed(() =>
  Object.entries(labels.value.lineStyles)
    .filter(([value]) => value !== 'cloudy' || ['rectangle', 'polygon'].includes(type.value ?? ''))
    .map(([value, label]) => ({ value, label })),
)

function setLineStyle(value: string | null) {
  const width = Math.max(1, style.value.strokeWidth)

  setStyle({
    cloudy: value === 'cloudy',
    dash:
      value === 'dashed' ? [width * 3, width * 2] : value === 'dotted' ? [0.1, width * 2] : null,
  })
}

const endings = computed(() =>
  Object.entries(labels.value.lineEndings).map(([value, label]) => ({ value, label })),
)

function setEnding(position: 0 | 1, value: PdfLineEnding) {
  const next = [...style.value.lineEndings] as [PdfLineEnding, PdfLineEnding]

  next[position] = value
  setStyle({ lineEndings: next })
}

const ALIGNMENTS: {
  edge: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom'
  icon: PdfIconName
}[] = [
  { edge: 'left', icon: 'alignLeft' },
  { edge: 'center', icon: 'alignCenter' },
  { edge: 'right', icon: 'alignRight' },
  { edge: 'top', icon: 'alignTop' },
  { edge: 'middle', icon: 'alignMiddle' },
  { edge: 'bottom', icon: 'alignBottom' },
]
const formatPercent = (value: number) =>
  new Intl.NumberFormat(config.value.locale, { style: 'percent' }).format(value)
</script>

<template>
  <div v-if="!type" v-bind="getStyles('panelBody')">
    <p v-bind="getStyles('empty')">{{ labels.nothingSelected }}</p>
  </div>
  <fieldset
    v-else
    v-bind="getStyles('panelBody')"
    :disabled="disabled"
    :aria-label="labels.panels.properties"
  >
    <Text size="sm" fw="600" mb="sm">
      {{ list.length > 1 ? labels.selectedCount(list.length) : labels.annotationTypes[type] }}
    </Text>
    <div v-if="!['image', 'signature', 'link'].includes(type)" v-bind="getStyles('propertyRow')">
      <span>{{ labels.color }}</span>
      <PdfColorPopover
        :label="labels.color"
        :model-value="style.color"
        @update:model-value="$event && setStyle({ color: $event })"
      />
    </div>
    <div v-if="hasFill" v-bind="getStyles('propertyRow')">
      <span>{{ labels.fill }}</span>
      <PdfColorPopover
        :label="labels.fill"
        :model-value="style.fill"
        clearable
        @update:model-value="setStyle({ fill: $event })"
      />
    </div>
    <template v-if="hasOpacity">
      <div v-bind="getStyles('propertyRow')">
        <span>{{ labels.opacity }}</span
        ><span>{{ formatPercent(style.opacity) }}</span>
      </div>
      <Slider
        :model-value="Math.round(style.opacity * 100)"
        :min="10"
        :max="100"
        :step="5"
        size="sm"
        mb="sm"
        :label="null"
        :disabled="disabled"
        :thumb-label="labels.opacity"
        @update:model-value="setStyle({ opacity: $event / 100 })"
      />
    </template>
    <template v-if="isShape">
      <NumberInput
        size="xs"
        mb="sm"
        :label="labels.lineWidth"
        :model-value="style.strokeWidth"
        :min="0.25"
        :max="40"
        :step="0.5"
        @update:model-value="Number($event) > 0 && setStyle({ strokeWidth: Number($event) })"
      />
      <Select
        v-if="type !== 'ink'"
        size="xs"
        mb="sm"
        :label="labels.lineStyle"
        :data="lineStyles"
        :model-value="lineStyle"
        :allow-deselect="false"
        @update:model-value="setLineStyle($event as string)"
      />
    </template>
    <Group v-if="isLine" gap="xs" grow mb="sm">
      <Select
        size="xs"
        :label="labels.lineStart"
        :data="endings"
        :model-value="style.lineEndings[0]"
        :allow-deselect="false"
        @update:model-value="setEnding(0, $event as PdfLineEnding)"
      />
      <Select
        size="xs"
        :label="labels.lineEnd"
        :data="endings"
        :model-value="style.lineEndings[1]"
        :allow-deselect="false"
        @update:model-value="setEnding(1, $event as PdfLineEnding)"
      />
    </Group>
    <template v-if="hasText">
      <Group gap="xs" grow mb="sm">
        <Select
          size="xs"
          :label="labels.fontFamily"
          :data="Object.entries(labels.fontFamilies).map(([value, label]) => ({ value, label }))"
          :model-value="style.fontFamily"
          :allow-deselect="false"
          @update:model-value="setStyle({ fontFamily: $event as PdfAnnotationStyle['fontFamily'] })"
        />
        <NumberInput
          size="xs"
          :label="labels.fontSize"
          :model-value="style.fontSize"
          :min="4"
          :max="200"
          @update:model-value="Number($event) >= 4 && setStyle({ fontSize: Number($event) })"
        />
      </Group>
      <div v-bind="getStyles('toolGroup')">
        <PdfButton
          icon="bold"
          :label="labels.bold"
          :active="style.bold"
          :size="30"
          @click="setStyle({ bold: !style.bold })"
        />
        <PdfButton
          icon="italic"
          :label="labels.italic"
          :active="style.italic"
          :size="30"
          @click="setStyle({ italic: !style.italic })"
        />
        <PdfButton
          v-for="(label, align) in labels.alignments"
          :key="align"
          :icon="`text${align[0]!.toUpperCase()}${align.slice(1)}` as PdfIconName"
          :label="label"
          :active="style.align === align"
          :size="30"
          @click="setStyle({ align })"
        />
      </div>
    </template>
    <template v-if="list.length > 1 && !disabled">
      <Text size="xs" mt="sm">{{ labels.arrange }}</Text>
      <div v-bind="getStyles('toolGroup')">
        <PdfButton
          v-for="{ edge, icon } in ALIGNMENTS"
          :key="edge"
          :icon="icon"
          :label="labels.arrangements[edge]"
          :size="30"
          @click="controller.attempt(() => annotations.align(edge))"
        />
      </div>
    </template>
  </fieldset>
  <div v-if="first && !['link', 'other'].includes(first.type)" v-bind="getStyles('panelFooter')">
    <NumberInput
      v-if="list.length === 1 && ['text', 'stamp', 'image', 'signature'].includes(first.type)"
      size="xs"
      mb="sm"
      :label="labels.rotation"
      :model-value="Math.round(first.rotation ?? 0)"
      :min="0"
      :max="359"
      :disabled="disabled"
      suffix="°"
      @update:model-value="update({ rotation: Number($event) || 0 })"
    />
    <Checkbox
      size="xs"
      mb="xs"
      :label="labels.printable"
      :model-value="first.printable !== false"
      :disabled="disabled"
      @update:checked="update({ printable: $event })"
    />
    <Checkbox
      v-if="!isMarkup(first.type) && controller.can('annotation:edit', first)"
      size="xs"
      :label="labels.locked"
      :model-value="!!first.locked"
      @update:checked="update({ locked: $event })"
    />
  </div>
</template>
