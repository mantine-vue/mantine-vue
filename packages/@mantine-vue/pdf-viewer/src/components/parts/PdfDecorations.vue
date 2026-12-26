<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import { getRotationMatrix } from '../../core/geometry'
import { createTextMeasure } from '../../core/measure'
import { getDecorationShape, getDecorationText, parsePageRange } from '../../core/pages'
import { isEmbeddableImage } from '../../core/utils'
import { usePdfContext } from '../../PdfViewer.context'
import type { PdfPage } from '../../types'
import PdfShapes from './PdfShapes.vue'

defineOptions({ name: 'PdfDecorations' })

const props = defineProps<{ page: PdfPage; index: number }>()

const { controller } = usePdfContext()
const ratios = reactive<Record<string, number>>({})

watch(
  controller.pages.decorations,
  (list) =>
    list.forEach(({ image }) => {
      if (image && isEmbeddableImage(image) && !(image in ratios) && typeof Image !== 'undefined') {
        const element = new Image()

        element.onload = () => {
          ratios[image] = element.naturalWidth / Math.max(1, element.naturalHeight)
        }
        element.src = image
      }
    }),
  { immediate: true },
)

const items = computed(() => {
  const geometry = controller.core.geometries.value[props.index]
  const count = controller.pageList.value.length

  return controller.pages.decorations.value.flatMap((decoration) => {
    const position = parsePageRange(decoration.pages, count)?.indexOf(props.index) ?? -1

    if (position === -1 || !geometry) {
      return []
    }

    const text = getDecorationText(decoration, {
      index: props.index,
      count,
      label: props.page.label ?? String(props.index + 1),
      title: controller.content.metadata.value.title ?? controller.name.value,
      date: new Date().toISOString().slice(0, 10),
      position,
    })
    const { shape, center, rotation } = getDecorationShape(decoration, {
      text,
      box: geometry.box,
      pageRotation: geometry.rotation,
      imageRatio: (decoration.image && ratios[decoration.image]) || 1,
      measure: createTextMeasure({
        fontSize: decoration.fontSize,
        fontFamily: 'sans',
        bold: decoration.kind === 'watermark',
        italic: false,
      }),
    })

    return decoration.image || text
      ? [
          {
            id: decoration.id,
            shapes: [shape],
            transform: `matrix(${getRotationMatrix(center, rotation).join(' ')})`,
          },
        ]
      : []
  })
})
</script>

<template>
  <g data-pdf-decorations>
    <PdfShapes
      v-for="item in items"
      :key="item.id"
      :shapes="item.shapes"
      :transform="item.transform"
    />
  </g>
</template>
