<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useDirection } from '@mantine-vue/core'
import { usePdfContext } from '../../PdfViewer.context'
import PdfButton from './PdfButton.vue'

defineOptions({ name: 'PdfToolStrip' })

defineProps<{ label: string }>()
const { getStyles, labels, ui } = usePdfContext()
const { dir } = useDirection()
const row = ref<HTMLElement | null>(null)
const back = ref(false)
const forward = ref(false)
let resize: ResizeObserver | undefined
let changes: MutationObserver | undefined

function measure() {
  const node = row.value
  if (!node) return
  const offset = Math.abs(node.scrollLeft)
  back.value = offset > 1
  forward.value = offset + node.clientWidth < node.scrollWidth - 1
}

function move(step: number) {
  const node = row.value
  if (node)
    node.scrollBy({
      left:
        step *
        (dir.value === 'rtl' ? -1 : 1) *
        (node.parentElement?.clientWidth ?? node.clientWidth) *
        0.65,
    })
}

watch(
  ui.mode,
  () => {
    if (row.value) row.value.scrollLeft = 0
    measure()
  },
  { flush: 'post' },
)

onMounted(() => {
  resize = new ResizeObserver(measure)
  resize.observe(row.value!)
  changes = new MutationObserver(measure)
  changes.observe(row.value!, { childList: true, subtree: true })
  measure()
})
onBeforeUnmount(() => {
  resize?.disconnect()
  changes?.disconnect()
})
</script>

<template>
  <div data-tool-strip>
    <PdfButton
      v-if="back"
      :icon="dir === 'rtl' ? 'chevronRight' : 'chevronLeft'"
      :label="labels.previousTools"
      @click="move(-1)"
    />
    <div
      ref="row"
      v-bind="getStyles('toolRow')"
      role="toolbar"
      :aria-label="label"
      @scroll.passive="measure"
    >
      <slot />
    </div>
    <PdfButton
      v-if="forward"
      :icon="dir === 'rtl' ? 'chevronLeft' : 'chevronRight'"
      :label="labels.nextTools"
      @click="move(1)"
    />
  </div>
</template>
