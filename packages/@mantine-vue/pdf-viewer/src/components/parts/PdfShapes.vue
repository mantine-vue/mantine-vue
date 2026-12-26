<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { keepsAppearance } from '../../core/annotations'
import { getCenter, getRotationMatrix } from '../../core/geometry'
import { createTextMeasure } from '../../core/measure'
import {
  getAnnotationShapes,
  toSvgPath,
  type PdfImageShape,
  type PdfPathShape,
  type PdfShape,
  type PdfTextShape,
} from '../../core/scene'
import { getCanvasFont, layoutText, type PdfTextLine } from '../../core/text'
import { getSafeImage, isEmbeddableImage } from '../../core/utils'
import type { PdfAnnotation } from '../../types'

defineOptions({ name: 'PdfShapes', inheritAttrs: false })

const props = defineProps<{
  annotation?: PdfAnnotation
  shapes?: PdfShape[]
  transform?: string

  /** Draws the look that the file contains, for annotations that cannot be drawn otherwise. */
  loadAppearance?: (annotation: PdfAnnotation) => Promise<string | null>
}>()

const appearance = shallowRef<string | null>(null)
const needsAppearance = computed(() => !!props.annotation && keepsAppearance(props.annotation))

watch(
  () => (needsAppearance.value ? props.annotation!.id : null),
  async (id) => {
    if (id !== null) {
      const image = await props.loadAppearance?.(props.annotation!).catch(() => null)

      appearance.value = image ?? null
    }
  },
  { immediate: true },
)

const shapes = computed<PdfShape[]>(() => {
  if (props.shapes) {
    return props.shapes
  }

  const { annotation } = props

  if (!annotation) {
    return []
  }

  return needsAppearance.value
    ? appearance.value
      ? [{ kind: 'image', rect: annotation.rect, image: appearance.value, opacity: 1 }]
      : []
    : getAnnotationShapes(annotation)
})

interface Item {
  path?: PdfPathShape & { d: string }
  text?: PdfTextShape & { font: string; lines: PdfTextLine[] }
  image?: PdfImageShape
}

const items = computed(() =>
  shapes.value.flatMap((shape): Item[] => {
    if (shape.kind === 'path') {
      return [{ path: { ...shape, d: toSvgPath(shape.segments) } }]
    }

    if (shape.kind === 'text') {
      return [
        {
          text: {
            ...shape,
            font: getCanvasFont(shape, shape.fontSize),
            lines: layoutText(shape, createTextMeasure(shape)).filter(({ text }) => text !== ''),
          },
        },
      ]
    }

    return isEmbeddableImage(shape.image) ? [{ image: shape }] : []
  }),
)

const transform = computed(() => {
  const { annotation } = props

  return (
    props.transform ??
    (annotation?.rotation
      ? `matrix(${getRotationMatrix(getCenter(annotation.rect), annotation.rotation).join(' ')})`
      : undefined)
  )
})
</script>

<template>
  <g :transform="transform">
    <template v-for="({ path, text, image }, index) in items" :key="index">
      <path
        v-if="path"
        :d="path.d"
        :stroke="path.stroke ?? 'none'"
        :fill="path.fill ?? 'none'"
        :stroke-width="path.strokeWidth"
        :stroke-dasharray="path.dash?.join(' ')"
        :opacity="path.opacity"
        :style="path.multiply ? { mixBlendMode: 'multiply' } : undefined"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <template v-if="text">
        <text
          v-for="(line, position) in text.lines"
          :key="position"
          :transform="`matrix(1 0 0 -1 ${line.x} ${line.baseline})`"
          :fill="text.color"
          :opacity="text.opacity"
          :style="{ font: text.font, whiteSpace: 'pre' }"
          direction="ltr"
        >
          {{ line.text }}
        </text>
      </template>
      <image
        v-if="image"
        :href="getSafeImage(image.image)"
        :opacity="image.opacity"
        :transform="`matrix(1 0 0 -1 ${image.rect.x} ${image.rect.y + image.rect.height})`"
        :width="image.rect.width"
        :height="image.rect.height"
        preserveAspectRatio="none"
      />
    </template>
  </g>
</template>
