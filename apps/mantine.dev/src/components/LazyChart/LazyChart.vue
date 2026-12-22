<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef, useAttrs, type Component } from 'vue'

defineOptions({ inheritAttrs: false })

const props = defineProps<{ type: 'area' | 'bar'; height: number }>()
const attrs = useAttrs()

const placeholder = ref<HTMLElement>()
const chart = shallowRef<Component>()
let observer: IntersectionObserver | undefined
let idleHandle: number | undefined

function load() {
  import('@mantine-vue/charts').then((charts) => {
    chart.value = props.type === 'area' ? charts.AreaChart : charts.BarChart
  })
}

function scheduleLoad() {
  idleHandle =
    typeof window.requestIdleCallback === 'function'
      ? window.requestIdleCallback(load, { timeout: 2000 })
      : window.setTimeout(load, 200)
}

onMounted(() => {
  if (!placeholder.value || !('IntersectionObserver' in window)) {
    scheduleLoad()
    return
  }

  observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer?.disconnect()
        scheduleLoad()
      }
    },
    { rootMargin: '200px' },
  )
  observer.observe(placeholder.value)
})

onBeforeUnmount(() => {
  observer?.disconnect()
  if (idleHandle !== undefined) {
    if (typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(idleHandle)
    else window.clearTimeout(idleHandle)
  }
})
</script>

<template>
  <component :is="chart" v-if="chart" v-bind="attrs" :height="props.height" />
  <div
    v-else
    ref="placeholder"
    :class="attrs.class"
    :style="{ height: `${props.height}px` }"
    aria-hidden="true"
  />
</template>
