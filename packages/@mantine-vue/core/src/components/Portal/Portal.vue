<script lang="ts">
const sharedPortal = { node: null as HTMLElement | null }
</script>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useAttrs, watch } from 'vue'
import { assignRef } from '@mantine-vue/hooks'
import type { PortalOwnProps, PortalSlots } from './Portal.types'

defineOptions({ name: 'Portal', inheritAttrs: false })

const props = withDefaults(defineProps<PortalOwnProps>(), {
  target: undefined,
  reuseTargetNode: true,
  rootRef: undefined,
})
defineSlots<PortalSlots>()

const attrs = useAttrs()
const mounted = ref(false)
const node = ref<HTMLElement | null>(null)
let ownsNode = false
/** Waits for `document.body` when it is temporarily absent, for example while a document is replaced. */
let bodyObserver: MutationObserver | null = null

function stopObservingBody() {
  bodyObserver?.disconnect()
  bodyObserver = null
}

function createPortalNode() {
  const element = document.createElement('div')
  element.setAttribute('data-portal', 'true')

  if (typeof attrs.class === 'string') {
    element.classList.add(...attrs.class.split(' ').filter(Boolean))
  }

  if (typeof attrs.style === 'object') {
    Object.assign(element.style, attrs.style)
  }

  if (typeof attrs.id === 'string') {
    element.setAttribute('id', attrs.id)
  }

  return element
}

function removeOwnedNode() {
  if (ownsNode && node.value?.parentNode) {
    node.value.parentNode.removeChild(node.value)
  }

  ownsNode = false
}

function resolveTarget() {
  removeOwnedNode()
  stopObservingBody()

  if (!props.target && !document.body) {
    node.value = null
    bodyObserver = new MutationObserver(() => {
      if (document.body) {
        resolveTarget()
      }
    })
    bodyObserver.observe(document.documentElement, { childList: true })
    return
  }

  if (props.target) {
    node.value =
      typeof props.target === 'string'
        ? document.querySelector<HTMLElement>(props.target) || createPortalNode()
        : props.target
    return
  }

  if (props.reuseTargetNode) {
    if (sharedPortal.node) {
      if (document.body.contains(sharedPortal.node)) {
        node.value = sharedPortal.node
        return
      }

      sharedPortal.node = null
    }

    const existingNode = document.querySelector<HTMLElement>('[data-mantine-shared-portal-node]')

    if (existingNode) {
      sharedPortal.node = existingNode
      node.value = existingNode
      return
    }

    const sharedNode = createPortalNode()
    sharedNode.setAttribute('data-mantine-shared-portal-node', 'true')
    document.body.appendChild(sharedNode)
    sharedPortal.node = sharedNode
    node.value = sharedNode
    return
  }

  const ownNode = createPortalNode()
  document.body.appendChild(ownNode)
  node.value = ownNode
  ownsNode = true
}

let stopWatching: (() => void) | undefined

/** The node is reported once per resolved target, so a waiting portal reports nothing. */
watch(node, (value) => {
  if (value) assignRef(props.rootRef, value)
})

onMounted(() => {
  mounted.value = true
  stopWatching = watch([() => props.target, () => props.reuseTargetNode], resolveTarget, {
    immediate: true,
  })
})

onBeforeUnmount(() => {
  stopWatching?.()
  stopObservingBody()
  removeOwnedNode()
})
</script>

<template>
  <Teleport v-if="mounted && node" :to="node">
    <slot />
  </Teleport>
</template>
