<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useDirection } from '@mantine-vue/core'
import { usePdfContext } from '../../PdfViewer.context'
import PdfThumbnail from './PdfThumbnail.vue'

defineOptions({ name: 'PdfPageList' })

const props = withDefaults(
  defineProps<{
    /** Width of the thumbnails in pixels. */
    width?: number

    /** Whether pages can be selected and moved. */
    organize?: boolean
  }>(),
  { width: 130, organize: false },
)

const { controller, labels, getStyles, ui } = usePdfContext()
const { pages, pageList, view } = controller
const { dir } = useDirection()
const root = ref<HTMLElement | null>(null)
const dragged = ref(false)

/** Position at which the dragged pages would be placed. */
const target = ref<number | null>(null)
const focused = ref(view.pageIndex.value)

const canOrganize = computed(() => props.organize && controller.can('organizePages'))

const getItem = (index: number) => root.value?.querySelector<HTMLElement>(`[data-index="${index}"]`)

watch(view.pageIndex, (index) => {
  focused.value = index

  if (!props.organize) {
    getItem(index)?.scrollIntoView({ block: 'nearest' })
  }
})
onMounted(() => getItem(view.pageIndex.value)?.scrollIntoView({ block: 'nearest' }))

function handleClick(event: MouseEvent, id: string, index: number) {
  focused.value = index

  if (canOrganize.value) {
    pages.select(id, { toggle: event.ctrlKey || event.metaKey, range: event.shiftKey })
    return
  }

  view.goTo(index)
}

function open(index: number) {
  if (props.organize) {
    ui.setMode('view')
    void nextTick(() => view.goTo(index))
  }
}

/* Moving with the pointer */

function handlePointerDown(event: PointerEvent, id: string) {
  if (
    !canOrganize.value ||
    event.button !== 0 ||
    event.shiftKey ||
    event.ctrlKey ||
    event.metaKey
  ) {
    return
  }

  const start = { x: event.clientX, y: event.clientY }
  const isTouch = event.pointerType === 'touch'
  let isActive = false
  let timer: ReturnType<typeof setTimeout> | undefined

  const begin = () => {
    isActive = true
    dragged.value = true

    if (!pages.selection.value.has(id)) {
      pages.select(id)
    }
  }
  const move = (next: PointerEvent) => {
    const distance = Math.hypot(next.clientX - start.x, next.clientY - start.y)

    if (!isActive) {
      if (isTouch && distance > 8) {
        stop()
      } else if (!isTouch && distance > 5) {
        begin()
      }

      return
    }

    target.value = findTarget(next)
    scrollNearEdge(next)
  }
  // Without this, the browser would scroll as soon as the finger moves.
  const preventScroll = (next: TouchEvent) => {
    if (isActive) {
      next.preventDefault()
    }
  }
  const finish = () => {
    const { value } = target

    if (isActive && value !== null) {
      moveTo(value)
    }

    stop()
  }
  const cancel = (next: KeyboardEvent) => {
    if (next.key === 'Escape') {
      next.stopPropagation()
      stop()
    }
  }
  const stop = () => {
    clearTimeout(timer)
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', finish)
    window.removeEventListener('pointercancel', stop)
    window.removeEventListener('keydown', cancel, true)
    window.removeEventListener('touchmove', preventScroll)
    target.value = null
    // The click that follows must not change the selection.
    setTimeout(() => {
      dragged.value = false
    })
  }

  if (isTouch) {
    timer = setTimeout(begin, 350)
  }

  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', finish)
  window.addEventListener('pointercancel', stop)
  window.addEventListener('keydown', cancel, true)
  window.addEventListener('touchmove', preventScroll, { passive: false })
}

function findTarget(event: PointerEvent) {
  let result: number | null = null
  let closest = Infinity

  root.value?.querySelectorAll<HTMLElement>('[data-index]').forEach((item) => {
    const rect = item.getBoundingClientRect()
    const x = rect.left + rect.width / 2
    const y = rect.top + rect.height / 2
    // Pages of the same row are closer than those above.
    const distance = Math.hypot(event.clientX - x, (event.clientY - y) * 2)

    if (distance < closest) {
      closest = distance
      const isAfter = dir.value === 'rtl' ? event.clientX < x : event.clientX > x

      result = Number(item.dataset.index) + (isAfter ? 1 : 0)
    }
  })

  return result
}

function scrollNearEdge(event: PointerEvent) {
  const node = root.value

  if (node) {
    const { top, bottom } = node.getBoundingClientRect()

    if (event.clientY < top + 50) {
      node.scrollTop -= 14
    } else if (event.clientY > bottom - 50) {
      node.scrollTop += 14
    }
  }
}

function moveTo(position: number) {
  const { size } = pages.selection.value

  void controller.attempt(() => {
    pages.move(pages.selection.value, position)
    ui.announce(labels.value.pagesMoved(size, position + 1))
  })
}

/* Keyboard */

function getColumns() {
  const items = [...(root.value?.querySelectorAll<HTMLElement>('[data-index]') ?? [])]
  const top = items[0]?.offsetTop

  return Math.max(1, items.filter((item) => item.offsetTop === top).length)
}

function handleKeydown(event: KeyboardEvent, id: string, index: number) {
  const isRtl = dir.value === 'rtl'
  const steps: Record<string, number> = {
    ArrowRight: isRtl ? -1 : 1,
    ArrowLeft: isRtl ? 1 : -1,
    ArrowDown: getColumns(),
    ArrowUp: -getColumns(),
    Home: -index,
    End: pageList.value.length - 1 - index,
  }
  const step = steps[event.key]

  if (step !== undefined) {
    event.preventDefault()
    event.stopPropagation()

    const next = Math.min(pageList.value.length - 1, Math.max(0, index + step))

    if (event.altKey && canOrganize.value) {
      if (!pages.selection.value.has(id)) {
        pages.select(id)
      }

      moveTo(step > 0 ? Math.min(pageList.value.length, index + step + 1) : next)
      void nextTick(() => {
        const position = pageList.value.findIndex((page) => page.id === id)

        focused.value = position
        getItem(position)?.focus()
      })
      return
    }

    focused.value = next
    void nextTick(() => getItem(next)?.focus())
    return
  }

  if (event.key === ' ' || event.key === 'Enter') {
    event.preventDefault()
    event.stopPropagation()

    if (canOrganize.value && event.key === ' ') {
      pages.select(id, { toggle: true, range: event.shiftKey })
    } else if (props.organize) {
      open(index)
    } else {
      view.goTo(index)
    }
  }
}
</script>

<template>
  <div
    ref="root"
    v-bind="getStyles('pageList', { style: { '--pdf-thumbnail': `${props.width}px` } })"
    role="listbox"
    :aria-label="labels.panels.thumbnails"
    :aria-multiselectable="canOrganize || undefined"
    :aria-orientation="props.organize ? 'horizontal' : 'vertical'"
    :data-organize="props.organize || undefined"
    :data-dragging="(dragged && target !== null) || undefined"
  >
    <div
      v-for="(page, index) in pageList"
      :key="page.id"
      v-bind="getStyles('pageItem')"
      role="option"
      :tabindex="index === Math.min(focused, pageList.length - 1) ? 0 : -1"
      :aria-selected="
        canOrganize ? pages.selection.value.has(page.id) : view.pageIndex.value === index
      "
      :aria-label="labels.page(page.label ?? String(index + 1))"
      :data-index="index"
      :data-current="view.pageIndex.value === index || undefined"
      :data-selected="(canOrganize && pages.selection.value.has(page.id)) || undefined"
      :data-drop="
        target === index
          ? 'before'
          : target === index + 1 && index === pageList.length - 1
            ? 'after'
            : undefined
      "
      @click="dragged || handleClick($event, page.id, index)"
      @dblclick="open(index)"
      @pointerdown="handlePointerDown($event, page.id)"
      @keydown="handleKeydown($event, page.id, index)"
      @dragstart.prevent
    >
      <PdfThumbnail :page="page" :index="index" :width="props.width" />
      <span v-bind="getStyles('pageLabel')">{{ page.label ?? index + 1 }}</span>
    </div>
  </div>
</template>
