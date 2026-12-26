<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useDirection } from '@mantine-vue/core'
import { usePdfContext } from '../../PdfViewer.context'
import { TEXT_TOOLS } from '../../composables/create-ui'
import PdfPageView from './PdfPageView.vue'
import PdfSelectionMenu from './PdfSelectionMenu.vue'

defineOptions({ name: 'PdfPages' })

const { controller, ui, tools, config, labels, getStyles, instructionsId } = usePdfContext()
const { view, pageList } = controller
const { dir } = useDirection()
const scroller = ref<HTMLElement | null>(null)
const content = ref<HTMLElement | null>(null)
const isPanning = ref(false)

/** Pages stay in the order of the document, so that screen readers read them in order. */
const pages = computed(() =>
  [...view.renderedPages.value]
    .sort((a, b) => a.index - b.index)
    .flatMap((place) => {
      const page = pageList.value[place.index]

      return page ? [{ page, place }] : []
    }),
)

const canSelectText = computed(
  () =>
    controller.can('copy') ||
    TEXT_TOOLS.some((tool) => ui.tool.value === tool) ||
    controller.can('annotate'),
)

// A large resize can virtualize the active result before its text layer
// gets a chance to reveal the exact match.
watch(
  [() => view.scroll.value.width, () => view.scroll.value.height, view.scale],
  () => {
    const active = controller.search.active.value
    if (
      active &&
      ui.panel.value === 'search' &&
      !view.visiblePages.value.some(({ index }) => index === active.pageIndex)
    ) {
      view.goTo(active.pageIndex, { remember: false })
    }
  },
  { flush: 'post' },
)

let observer: ResizeObserver | undefined

onMounted(() => {
  view.attach(scroller.value)
  observer = new ResizeObserver(() => view.measure())
  observer.observe(scroller.value!)
  document.addEventListener('selectionchange', handleSelectionChange)
})
onBeforeUnmount(() => {
  observer?.disconnect()
  view.attach(null)
  document.removeEventListener('selectionchange', handleSelectionChange)
  clearTimeout(selectionTimer)
})

/* Text */

let selectionTimer: ReturnType<typeof setTimeout> | undefined
let isPointerDown = false

/** Phones change the selection with handles outside of the page, without pointer events. */
function handleSelectionChange() {
  clearTimeout(selectionTimer)

  const selection = window.getSelection()

  if (selection?.isCollapsed) {
    tools.textSelection.value = null
    return
  }

  if (!isPointerDown) {
    selectionTimer = setTimeout(() => tools.handleTextSelected(content.value), 250)
  }
}

function handlePointerUp() {
  isPointerDown = false
  // The selection is up to date after the event.
  clearTimeout(selectionTimer)
  selectionTimer = setTimeout(() => tools.handleTextSelected(content.value))
}

function handleCopy(event: ClipboardEvent) {
  if ((event.target as Element).closest('input, textarea')) {
    return
  }

  if (!controller.can('copy')) {
    event.preventDefault()
    controller.core.log('denied', { detail: 'copy' })
    ui.notify(labels.value.errors['permission-denied'], 'error')
    return
  }

  controller.core.log('copy')
}

/* Moving the view with the hand or the middle button */

function handlePointerDown(event: PointerEvent) {
  isPointerDown = true
  window.addEventListener(
    'pointerup',
    () => {
      isPointerDown = false
    },
    { once: true },
  )

  const node = scroller.value!
  const isHand = ui.tool.value === 'hand' && event.button === 0

  if ((!isHand && event.button !== 1) || event.pointerType === 'touch') {
    return
  }

  event.preventDefault()

  const start = { x: event.clientX, y: event.clientY, left: node.scrollLeft, top: node.scrollTop }
  const move = (next: PointerEvent) => {
    node.scrollLeft = start.left - next.clientX + start.x
    node.scrollTop = start.top - next.clientY + start.y
  }
  const stop = () => {
    isPanning.value = false
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', stop)
    window.removeEventListener('pointercancel', stop)
  }

  isPanning.value = true
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', stop)
  window.addEventListener('pointercancel', stop)
}

/* Zoom with the wheel and two fingers */

const getAnchor = (event: { clientX: number; clientY: number }) => {
  const bounds = scroller.value!.getBoundingClientRect()

  return { left: event.clientX - bounds.left, top: event.clientY - bounds.top }
}

let turnedAt = 0

function handleWheel(event: WheelEvent) {
  if (event.ctrlKey || event.metaKey) {
    event.preventDefault()

    // Touchpads send many small steps, and wheels a few large ones.
    const factor = Math.exp(-Math.max(-60, Math.min(60, event.deltaY)) * 0.006)

    view.setZoom(view.zoomFactor.value * factor, getAnchor(event))
    return
  }

  if (view.mode.value !== 'page' || Math.abs(event.deltaY) < 8) {
    return
  }

  // Page by page, the wheel turns the page as soon as its end is reached.
  const node = scroller.value!
  const isAtEnd = node.scrollTop + node.clientHeight >= node.scrollHeight - 2
  const isAtStart = node.scrollTop <= 1

  if ((event.deltaY > 0 ? isAtEnd : isAtStart) && Date.now() - turnedAt > 350) {
    turnedAt = Date.now()
    event.preventDefault()

    if (event.deltaY > 0) {
      view.next()
    } else {
      view.previous()
    }
  }
}

let pinch: { distance: number; zoom: number } | null = null

const getDistance = ([a, b]: TouchList | Touch[]) =>
  Math.hypot(a!.clientX - b!.clientX, a!.clientY - b!.clientY)

function handleTouchStart(event: TouchEvent) {
  if (event.touches.length === 2) {
    pinch = {
      distance: getDistance([...event.touches]),
      zoom: view.zoomFactor.value,
    }
  }
}

function handleTouchMove(event: TouchEvent) {
  if (!pinch || event.touches.length !== 2) {
    return
  }

  event.preventDefault()

  const [a, b] = [...event.touches] as [Touch, Touch]

  view.setZoom(
    (pinch.zoom * getDistance([a, b])) / pinch.distance,
    getAnchor({ clientX: (a.clientX + b.clientX) / 2, clientY: (a.clientY + b.clientY) / 2 }),
  )
}

/* Pages are turned by swiping when only one is shown. */

let swipe: { x: number; y: number; at: number } | null = null

function handleTouchEnd(event: TouchEvent) {
  if (event.touches.length < 2) {
    pinch = null
  }

  const touch = event.changedTouches[0]
  const node = scroller.value!

  if (
    swipe &&
    touch &&
    view.mode.value === 'page' &&
    ui.tool.value === 'select' &&
    node.scrollWidth <= node.clientWidth + 2 &&
    Date.now() - swipe.at < 600
  ) {
    const dx = touch.clientX - swipe.x

    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(touch.clientY - swipe.y) * 2) {
      if (dx < 0 !== (dir.value === 'rtl')) {
        view.next()
      } else {
        view.previous()
      }
    }
  }

  swipe = null
}

function rememberTouch(event: TouchEvent) {
  const touch = event.touches[0]!

  swipe = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY, at: Date.now() } : null
  handleTouchStart(event)
}

// Vue adds passive listeners for these events, which cannot stop the browser from zooming.
watch(scroller, (node, previous) => {
  previous?.removeEventListener('wheel', handleWheel)
  previous?.removeEventListener('touchmove', handleTouchMove)
  node?.addEventListener('wheel', handleWheel, { passive: false })
  node?.addEventListener('touchmove', handleTouchMove, { passive: false })
})

function handleClick(event: MouseEvent) {
  if (!view.presenting.value || event.button !== 0) {
    return
  }

  if ((event.target as Element).closest('a, button')) {
    return
  }

  view.next()
}
</script>

<template>
  <div
    ref="scroller"
    v-bind="getStyles('viewport')"
    role="region"
    tabindex="0"
    dir="ltr"
    :aria-label="labels.document"
    :aria-describedby="instructionsId"
    :data-tool="ui.tool.value"
    :data-panning="isPanning || undefined"
    :data-dragging="tools.isDragging.value || undefined"
    :data-night="view.nightMode.value || undefined"
    :data-paged="view.mode.value === 'page' || undefined"
    :data-selectable="canSelectText || undefined"
    data-pdf-viewport
    @scroll.passive="view.handleScroll()"
    @pointerdown="handlePointerDown"
    @touchstart.passive="rememberTouch"
    @touchend.passive="handleTouchEnd"
    @touchcancel.passive="handleTouchEnd"
    @click="handleClick"
    @copy="handleCopy"
  >
    <div
      ref="content"
      v-bind="
        getStyles('pages', {
          style: {
            width: `${view.layout.value.width}px`,
            height: `${view.layout.value.height}px`,
          },
        })
      "
      @pointerup="handlePointerUp"
    >
      <PdfPageView v-for="{ page, place } in pages" :key="page.id" :page="page" :place="place" />
      <PdfSelectionMenu v-if="config.sections.selectionMenu && !view.presenting.value" :dir="dir" />
    </div>
  </div>
</template>
